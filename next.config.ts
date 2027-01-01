import type { NextConfig } from "next";

// Signed-in screens and sign-in must never sit inside another site's frame.
const NOT_FRAMEABLE = ["/admin/:path*", "/platform/:path*", "/signin", "/start", "/s/:slug/admin/:path*"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Enables forbidden() so a non-member of an organization gets a real 403 page.
  experimental: { authInterrupts: true },
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] },
      ...NOT_FRAMEABLE.map((source) => ({ source, headers: [{ key: "X-Frame-Options", value: "DENY" }] })),
    ];
  },
};

export default nextConfig;
