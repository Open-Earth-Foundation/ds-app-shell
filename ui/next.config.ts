import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The Dockerfile runs the standalone server (.next/standalone/server.js).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // No Next.js badge in the corner during demos (next dev).
  devIndicators: false,
};

export default nextConfig;
