import type { NextConfig } from "next";
import { API_URL } from "./src/lib/endpoints";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  reactStrictMode: true,
  
  // ✓ Cấu hình image optimization
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "3001",
      },
    ],
  },

  // ✓ Cấu hình headers bảo mật
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },

  async rewrites() {
    const uploadOrigin = (process.env.NEXT_PUBLIC_IMAGE_HOST || new URL(API_URL).origin)
      .replace(/\/+$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${API_URL}/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${uploadOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
