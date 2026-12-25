import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files: the Go server serves them in production (see /Dockerfile).
  output: "export",
  turbopack: {
    // The whole repo, so that the app can import ../content.
    root: path.join(import.meta.dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
