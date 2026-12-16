import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  transpilePackages: ["@skateshop/db", "@skateshop/ui"],
};

export default nextConfig;
