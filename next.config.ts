import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Enables forbidden() so a non-member of an organization gets a real 403 page.
  experimental: { authInterrupts: true },
};

export default nextConfig;
