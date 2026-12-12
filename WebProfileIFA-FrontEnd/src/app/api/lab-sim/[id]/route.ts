import { createNonce } from "@/lib/csp";
import { readFile } from "fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { join } from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIMULATIONS = new Map<string, string>([
  ["uri-url-urn", "uri-url-urn.html"],
  ["dns", "dns.html"],
  ["cli-curl-dns", "cli-curl-dns.html"],
  ["http-req-res", "http-req-res.html"],
  ["http-rtt", "http-rtt.html"],
  ["http-evolution", "http-evolution.html"],
  ["web-cache", "web-cache.html"],
  ["http-cookies", "http-cookies.html"],
  ["smtp", "smtp.html"],
  ["ftp", "ftp.html"],
  ["cipher-klasik", "cipher-klasik.html"],
  ["serangan-kriptografi", "serangan-kriptografi.html"],
  ["stream-block-cipher", "stream-block-cipher.html"],
  ["diffie-hellman-rsa", "diffie-hellman-rsa.html"],
  ["hash-signature-ca", "hash-signature-ca.html"],
  ["protokol-autentikasi", "protokol-autentikasi.html"],
  ["keamanan-multilayer", "keamanan-multilayer.html"],
  ["keamanan-perimeter", "keamanan-perimeter.html"],
  ["wifi-bss-ess-scanning", "wifi-bss-ess-scanning.html"],
  ["wifi-mac-rts-cts", "wifi-mac-rts-cts.html"],
  ["bluetooth-pan-piconet-ble", "bluetooth-pan-piconet-ble.html"],
  ["seluler-4g-5g", "seluler-4g-5g.html"],
  ["mobilitas-layer3-mobile-ip", "mobilitas-layer3-mobile-ip.html"],
  ["mobile-ip-indirect-direct-routing", "mobile-ip-indirect-direct-routing.html"],
  ["desain-konfigurasi-ap", "desain-konfigurasi-ap.html"],
  ["nat-pat-vpn", "nat-pat-vpn.html"],
  ["sdn-openflow-nfv", "sdn-openflow-nfv.html"],
  ["mqtt-coap-edge", "mqtt-coap-edge.html"],
]);

const SIM_DIR = join(process.cwd(), "src", "data", "simulations");

function resolveSafeNonce(headerVal: string | null): string {
  const match = headerVal ? /^[A-Za-z0-9+/=_-]{16,128}$/.exec(headerVal) : null;
  return match ? match[0] : createNonce();
}

function replaceLastTag(html: string, closingTag: string, replacement: string): string {
  const index = html.toLowerCase().lastIndexOf(closingTag.toLowerCase());
  if (index === -1) return html;
  return html.slice(0, index) + replacement + html.slice(index + closingTag.length);
}

function buildResizeBridge(nonceAttr: string): string {
  // Override viewport-height stretching on html/body and measure actual child
  // element bottoms so the iframe never enters a +Npx growth feedback loop and
  // shrinks cleanly when switching to a shorter tab.
  const openScript = ["<script ", nonceAttr, ">"].join("");
  return `<style>html,body{height:auto!important;min-height:0!important;max-width:100%!important;overflow-x:clip!important;}</style>
${openScript}
(function(){
  if(window.parent===window)return;
  var last=0;
  function measure(){
    if(!document.body)return 0;
    var cs=window.getComputedStyle(document.body);
    var padBottom=parseFloat(cs.paddingBottom)||0;
    var maxBottom=0;
    var nodes=document.body.children;
    var scrollY=window.scrollY||0;
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.tagName==="SCRIPT"||el.tagName==="STYLE")continue;
      var r=el.getBoundingClientRect();
      var bottom=r.bottom+scrollY;
      if(r.height>0&&bottom>maxBottom)maxBottom=bottom;
    }
    return Math.ceil(maxBottom+padBottom);
  }
  function send(){
    var h=measure();
    if(h>0&&Math.abs(h-last)>1){
      last=h;
      window.parent.postMessage({type:"sim-height",height:h},"*");
    }
  }
  window.addEventListener("load",send);
  window.addEventListener("resize",send);
  if(typeof ResizeObserver!=="undefined"&&document.body){
    var ro=new ResizeObserver(send);
    var nodes=document.body.children;
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i];
      if(el.tagName!=="SCRIPT"&&el.tagName!=="STYLE")ro.observe(el);
    }
  }
  if(typeof MutationObserver!=="undefined"&&document.body){
    new MutationObserver(send).observe(document.body,{childList:true,subtree:true,attributes:true});
  }
  setTimeout(send,60);
  setTimeout(send,300);
})();
</script>`;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const filename = SIMULATIONS.get(id);
  if (!filename) {
    return new NextResponse("Simulation not found", { status: 404 });
  }

  // Reuse the per-request nonce from proxy.ts when present so the CSP header
  // and inline <script nonce="..."> tags always match.
  const nonce = resolveSafeNonce(request.headers.get("x-nonce"));
  const nonceAttr = ['nonce="', nonce, '"'].join("");
  const [rawHtml, headingCss] = await Promise.all([
    readFile(join(SIM_DIR, filename), "utf8"),
    readFile(join(SIM_DIR, "lab-heading.css"), "utf8"),
  ]);

  const noncedHtml = rawHtml.replace(/<script(\s|>)/gi, (_m, sep: string) =>
    ["<script ", nonceAttr, sep].join(""),
  );
  const withHeadingCss = replaceLastTag(
    noncedHtml,
    "</head>",
    `<style>${headingCss}</style>\n</head>`,
  );
  const stampedHtml = replaceLastTag(
    withHeadingCss,
    "</body>",
    `${buildResizeBridge(nonceAttr)}\n</body>`,
  );

  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
  ].join("; ");

  return new NextResponse(stampedHtml, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": csp,
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    },
  });
}
