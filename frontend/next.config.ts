import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@medilo/shared"],
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: { unoptimized: true },
  experimental: {
    serverSourceMaps: false,
    turbopackFileSystemCacheForBuild: false,
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
