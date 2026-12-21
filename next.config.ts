import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the same build is hosted on the web and bundled into the Android app (Capacitor).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
