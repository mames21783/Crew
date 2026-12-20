import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
