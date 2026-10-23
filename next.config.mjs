const isProd = process.env.NODE_ENV === "production";

// Pages and route handlers get their Content-Security-Policy (with a per-request
// script nonce) from src/proxy.ts. Only files the proxy never sees (static
// images/templates) use this fixed, script-free policy.
// Stage 1 of the CSP rollout: the policy that has always been enforced here
// ('unsafe-inline' scripts) stays enforced, while src/proxy.ts only *reports*
// the stricter nonce policy. Stage 2 deletes this and enforces the proxy's.
const legacyPageCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://api.bigdatacloud.net",
  "frame-src 'self' https://calendar.google.com https://www.google.com https://maps.google.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const staticAssetCsp = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "frame-ancestors 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: {
    // Safe here: only ever serves our own trusted files under /public, never
    // user-uploaded or remote SVGs.
    dangerouslyAllowSVG: true,
  },
  async headers() {
    return [
      {
        // Static files the proxy never sees: no scripts, ever (matters for SVGs
        // opened directly, which can otherwise carry <script>).
        source: "/(images|templates)/:path*",
        headers: [{ key: "Content-Security-Policy", value: staticAssetCsp }],
      },
      {
        // Everything except the static files covered by the rule above.
        source: "/((?!images/|templates/).*)",
        headers: [{ key: "Content-Security-Policy", value: legacyPageCsp }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self), interest-cohort=()",
          },
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
        ],
      },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
  turbopack: {
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
