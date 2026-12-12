#!/usr/bin/env node
/**
 * Verifies DNS records, anti-wildcard hygiene, CAA, HTTPS/HSTS headers, and
 * homepage/sitemap content integrity (including Googlebot UA cloaking check)
 * for ilhamfirmanashari.my.id.
 *
 * Exits non-zero if any record drifts or suspicious redirect/spam is seen.
 */

import { Resolver } from "node:dns/promises";

const ROOT_DOMAIN = "ilhamfirmanashari.my.id";

const EXPECTED_A_RECORDS = [
  { host: "ilhamfirmanashari.my.id", ips: parseCsv(process.env.DNS_EXPECTED_ROOT_IPS, ["103.13.207.93"]) },
  { host: "www.ilhamfirmanashari.my.id", ips: parseCsv(process.env.DNS_EXPECTED_WWW_IPS, ["103.13.207.93"]) },
  { host: "research.ilhamfirmanashari.my.id", ips: parseCsv(process.env.DNS_EXPECTED_RESEARCH_IPS, ["103.13.207.93"]) },
  { host: "lab.ilhamfirmanashari.my.id", ips: parseCsv(process.env.DNS_EXPECTED_LAB_IPS, ["191.222.38.45"]) },
];

const EXPECTED_NS = parseCsv(process.env.DNS_EXPECTED_NS, [
  "nsid1.rumahweb.com",
  "nsid2.rumahweb.net",
  "nsid3.rumahweb.biz",
  "nsid4.rumahweb.org",
]);

const EXPECTED_CAA_ISSUERS = parseCsv(process.env.DNS_EXPECTED_CAA, ["letsencrypt.org"]);
const REQUIRE_DNSSEC = process.env.REQUIRE_DNSSEC === "true";

// Common Indonesian slot/gambling SEO spam phrases ("DNS gacor" / cloaking).
const SPAM_INDICATORS = [
  "slot gacor",
  "situs slot",
  "judi online",
  "daftar slot",
  "link gacor",
  "rtp live",
  "maxwin",
  "togel online",
  "sbobet",
  "bandar togel",
  "deposit pulsa tanpa potongan",
];

const RESOLVERS = [
  { name: "Cloudflare", ip: "1.1.1.1" },
  { name: "Google", ip: "8.8.8.8" },
];

function parseCsv(raw, fallback) {
  if (!raw || !raw.trim()) return fallback;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase().replace(/\.$/, ""))
    .filter(Boolean);
}

function makeResolver(ip) {
  const r = new Resolver({ timeout: 5000, tries: 2 });
  r.setServers([ip]);
  return r;
}

function sameSet(actual, expected) {
  const a = [...new Set(actual.map((x) => x.toLowerCase().replace(/\.$/, "")))].sort();
  const b = [...new Set(expected.map((x) => x.toLowerCase().replace(/\.$/, "")))].sort();
  return a.length === b.length && a.every((val, i) => val === b[i]);
}

async function checkDns() {
  const errors = [];
  const resolvers = RESOLVERS.map((r) => ({ ...r, client: makeResolver(r.ip) }));

  // 1. Nameservers
  for (const r of resolvers) {
    try {
      const ns = await r.client.resolveNs(ROOT_DOMAIN);
      if (!sameSet(ns, EXPECTED_NS)) {
        errors.push(`[${r.name}] NS mismatch: got [${ns.join(", ")}], expected [${EXPECTED_NS.join(", ")}]`);
      } else {
        console.log(`OK [${r.name}] NS: ${ns.sort().join(", ")}`);
      }
    } catch (err) {
      errors.push(`[${r.name}] NS lookup failed: ${err.message}`);
    }
  }

  // 2. A records for root & all active subdomains
  for (const target of EXPECTED_A_RECORDS) {
    for (const r of resolvers) {
      try {
        const ips = await r.client.resolve4(target.host);
        if (!sameSet(ips, target.ips)) {
          errors.push(
            `[${r.name}] A record mismatch for ${target.host}: got [${ips.join(", ")}], expected [${target.ips.join(", ")}]`,
          );
        } else {
          console.log(`OK [${r.name}] A ${target.host} -> ${ips.join(", ")}`);
        }
      } catch (err) {
        errors.push(`[${r.name}] A lookup failed for ${target.host}: ${err.message}`);
      }
    }
  }

  // 3. Anti-wildcard DNS canary check
  const canaryHost = `canary-no-wildcard-${Date.now()}.${ROOT_DOMAIN}`;
  for (const r of resolvers) {
    try {
      const ips = await r.client.resolve4(canaryHost);
      errors.push(`[${r.name}] Unexpected wildcard DNS match for ${canaryHost}: ${ips.join(", ")}`);
    } catch (err) {
      if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
        console.log(`OK [${r.name}] No wildcard DNS (${canaryHost} -> ${err.code})`);
      } else {
        errors.push(`[${r.name}] Wildcard canary lookup error (${canaryHost}): ${err.code || err.message}`);
      }
    }
  }

  // 4. CAA records
  for (const r of resolvers) {
    try {
      const caa = await r.client.resolveCaa(ROOT_DOMAIN);
      const values = caa.map((entry) => entry.issue || entry.issuewild).filter(Boolean);
      if (values.length === 0) {
        errors.push(`[${r.name}] Missing CAA records for ${ROOT_DOMAIN}`);
      } else {
        const unexpected = values.filter((v) => !EXPECTED_CAA_ISSUERS.includes(v.toLowerCase()));
        if (unexpected.length > 0) {
          errors.push(`[${r.name}] Unexpected CAA issuers: ${unexpected.join(", ")}`);
        } else {
          console.log(`OK [${r.name}] CAA: ${[...new Set(values)].join(", ")}`);
        }
      }
    } catch (err) {
      errors.push(`[${r.name}] CAA lookup failed: ${err.message}`);
    }
  }

  // 5. DNSSEC DS check via Cloudflare DoH JSON API (reports status; fails only if REQUIRE_DNSSEC=true)
  try {
    const doh = await fetch(`https://cloudflare-dns.com/dns-query?name=${ROOT_DOMAIN}&type=DS`, {
      headers: { Accept: "application/dns-json" },
      signal: AbortSignal.timeout(8000),
    });
    const data = await doh.json();
    const hasDs = Array.isArray(data.Answer) && data.Answer.length > 0 && data.AD === true;
    if (hasDs) {
      console.log(`OK [DNSSEC] Validated DS record active (AD=true, answers=${data.Answer.length})`);
    } else if (REQUIRE_DNSSEC) {
      errors.push(`[DNSSEC] DS record missing or unvalidated (AD=${data.AD})`);
    } else {
      console.log(`WARN [DNSSEC] DS record not yet configured (set REQUIRE_DNSSEC=true once enabled)`);
    }
  } catch (err) {
    if (REQUIRE_DNSSEC) {
      errors.push(`[DNSSEC] DoH DS check failed: ${err.message}`);
    } else {
      console.log(`WARN [DNSSEC] Could not query DoH DS status: ${err.message}`);
    }
  }

  return errors;
}

async function checkHttpAndContent() {
  const errors = [];
  const allowedHttpRedirects = new Set([`https://${ROOT_DOMAIN}`, `https://www.${ROOT_DOMAIN}`]);

  // 1. HTTP -> HTTPS redirect check
  try {
    const res = await fetch(`http://${ROOT_DOMAIN}/`, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const loc = res.headers.get("location");
    if (res.status !== 301 && res.status !== 308) {
      errors.push(`HTTP redirect status expected 301/308, got ${res.status}`);
    } else if (!loc) {
      errors.push("HTTP redirect missing Location header");
    } else {
      const origin = new URL(loc, `http://${ROOT_DOMAIN}/`).origin;
      if (!allowedHttpRedirects.has(origin)) {
        errors.push(`Unexpected HTTP redirect destination: ${loc}`);
      } else {
        console.log(`OK [HTTP->HTTPS] ${res.status} -> ${loc}`);
      }
    }
  } catch (err) {
    errors.push(`HTTP redirect check failed: ${err.message}`);
  }

  // 2. HTTPS + HSTS check on all hosts
  for (const { host } of EXPECTED_A_RECORDS) {
    try {
      const res = await fetch(`https://${host}/`, {
        redirect: "manual",
        signal: AbortSignal.timeout(12000),
      });
      const hsts = res.headers.get("strict-transport-security");
      if (res.status !== 200) {
        errors.push(`HTTPS status mismatch for ${host}: got ${res.status}`);
      } else if (!hsts) {
        errors.push(`Missing Strict-Transport-Security header on ${host}`);
      } else {
        console.log(`OK [HTTPS] ${host} -> 200 (HSTS: ${hsts})`);
      }
    } catch (err) {
      errors.push(`HTTPS check failed for ${host}: ${err.message}`);
    }
  }

  // 3. Anti-cloaking & anti-spam content inspection (normal UA + Googlebot UA)
  const urlsToInspect = [
    { url: `https://${ROOT_DOMAIN}/`, expectBrand: true },
    { url: `https://${ROOT_DOMAIN}/blogs`, expectBrand: true },
    { url: `https://${ROOT_DOMAIN}/sitemap.xml`, expectBrand: false },
  ];
  const userAgents = [
    { label: "browser", value: "Mozilla/5.0 (compatible; WebProfileIFA-Monitor/1.0)" },
    { label: "googlebot", value: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
  ];

  for (const target of urlsToInspect) {
    for (const ua of userAgents) {
      try {
        const res = await fetch(target.url, {
          headers: { "User-Agent": ua.value },
          redirect: "manual",
          signal: AbortSignal.timeout(12000),
        });
        if (res.status !== 200) {
          errors.push(`[${ua.label}] ${target.url} returned status ${res.status} (location=${res.headers.get("location") || "none"})`);
          continue;
        }
        const body = (await res.text()).toLowerCase();
        if (target.expectBrand && !body.includes("ilham")) {
          errors.push(`[${ua.label}] Expected brand marker missing on ${target.url}`);
        }
        if (body.includes("http-equiv=\"refresh\"") || body.includes("http-equiv='refresh'")) {
          errors.push(`[${ua.label}] Suspicious meta refresh found on ${target.url}`);
        }
        const hits = SPAM_INDICATORS.filter((term) => body.includes(term));
        if (hits.length > 0) {
          errors.push(`[${ua.label}] Suspicious spam terms on ${target.url}: ${hits.join(", ")}`);
        } else {
          console.log(`OK [Content:${ua.label}] ${target.url} clean (${body.length} bytes)`);
        }
      } catch (err) {
        errors.push(`[${ua.label}] Fetch failed for ${target.url}: ${err.message}`);
      }
    }
  }

  return errors;
}

async function main() {
  const dnsErrors = await checkDns();
  const httpErrors = await checkHttpAndContent();
  const allErrors = [...dnsErrors, ...httpErrors];

  if (allErrors.length > 0) {
    console.error("\nSECURITY MONITOR FAILED:");
    for (const msg of allErrors) {
      console.error(`- ${msg}`);
    }
    process.exit(1);
  }

  console.log("\nALL DNS & SITE INTEGRITY CHECKS PASSED.");
}

main();
