import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    // Shared hosting caps processes per account; deploy/server-build.sh lowers this there.
    ...(process.env.BUILD_CPUS ? { cpus: Number(process.env.BUILD_CPUS) } : {}),
  },
  // A self-contained server build, which is what gets copied to cPanel.
  output: "standalone",
  outputFileTracingExcludes: { "/*": ["./uploads/**", "./migration/**", "./db/backups/**"] },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
