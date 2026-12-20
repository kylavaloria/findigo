import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Listing photos are uploaded through server actions (up to 3 MB each).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
