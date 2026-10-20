const isProd = process.env.NODE_ENV === "production";

const csp = [
  "default-src 'self'",
  // Next.js injects inline hydration/runtime scripts; a nonce-based CSP would
  // require wiring nonces through every layout, so we accept 'unsafe-inline'
  // here rather than a brittle partial implementation.
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // Google's own avatar CDN, for OAuth profile photos (student/admin login).
  "img-src 'self' data: https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  // Reverse geocoding runs in the browser only after geolocation permission.
  "connect-src 'self' https://api.bigdatacloud.net",
  // Public pages embed Google Calendar, the office location from Google Maps,
  // and YouTube videos inserted through the blog post editor. 'self' is for
  // the admin Perwalian chatbot's own PDF preview modal, which iframes one
  // of our own routes.
  "frame-src 'self' https://calendar.google.com https://www.google.com https://maps.google.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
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
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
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
