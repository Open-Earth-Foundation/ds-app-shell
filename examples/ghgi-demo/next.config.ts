import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server in .next/standalone, for a container image.
  output: "standalone",
};

export default nextConfig;
