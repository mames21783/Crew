import type { NextConfig } from "next";

// Safety headers on every page. They change nothing you can see:
// - no other site can show Cuadrix inside a frame (stops "clickjacking" on sign and pay buttons)
// - links to other sites never carry a customer's private /e, /i or /s address
// - the browser never guesses a file type (an uploaded "image" can't run as a page)
// - microphone and camera only for Cuadrix itself; location never
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  experimental: {
    // Room for an owner's logo (the phone shrinks it to well under 1 MB first).
    serverActions: { bodySizeLimit: "2mb" },
  },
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
