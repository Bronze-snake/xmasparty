import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  outputFileTracingIncludes: { "/admin/guests": ["./docs/guests-rsvp-2026.csv"] },
};

export default nextConfig;
