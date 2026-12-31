import type { NextConfig } from "next";

// Read at run time, so the build cannot find them by itself.
const pdfFiles = ["./node_modules/@sparticuz/chromium/bin/*", "./node_modules/playwright-core/browsers.json"];

// Every page depends on the login and the language cookie, so page caching is left off.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The PDF code reads these at run time, so they must ship with the server build.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@fontsource/noto-sans*/files/*-{400,700}-normal.woff2"],
    "/app/quotations/*/pdf": pdfFiles,
    "/s/*": pdfFiles,
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
