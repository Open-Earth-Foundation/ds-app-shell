import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server in .next/standalone, for a container image.
  output: "standalone",
  // No Next.js badge in the corner during demos (next dev).
  devIndicators: false,
};

export default nextConfig;
