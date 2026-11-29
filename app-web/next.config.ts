import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // @anchor-lang/core references Node built-ins (workspace loader, NodeWallet) that the
      // browser never calls. Stub them out of the client bundle.
      config.resolve.fallback = { ...config.resolve.fallback, fs: false, path: false, os: false };
    }
    return config;
  },
};

export default nextConfig;
