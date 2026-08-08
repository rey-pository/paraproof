import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Coinbase's Smart Wallet connector (pulled in by RainbowKit's default wallet list)
  // dynamically imports optional @x402/* payment packages we don't install; externalizing
  // it stops the bundler from trying to statically resolve those and crashing SSR.
  serverExternalPackages: ["@coinbase/cdp-sdk", "@base-org/account"],
};

export default nextConfig;
