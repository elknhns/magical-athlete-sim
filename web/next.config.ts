import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files: the Go server serves them in production (see /Dockerfile).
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
