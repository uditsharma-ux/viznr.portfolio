import type { NextConfig } from "next";

/** Every page is static, so nothing here needs a server at request time. */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"] },
};

export default nextConfig;
