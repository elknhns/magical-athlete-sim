import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files: served from S3 + CloudFront in production.
  output: "export",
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
