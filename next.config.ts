import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CHAD has no server code. The build writes plain files to `out`.
  output: "export",
  reactStrictMode: true,
  devIndicators: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } },
  },
};

export default nextConfig;
