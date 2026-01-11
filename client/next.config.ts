import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Allow ngrok for mobile development */
  allowedDevOrigins: [
    'ommatidial-diamond-intertergal.ngrok-free.dev',
    '*.ngrok-free.app',
    '*.ngrok.io',
  ],

  /* Skip trailing slash redirects for API proxy */
  skipTrailingSlashRedirect: true,

  /* Proxy API requests to backend */
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8000/api/:path*',
      },
      {
        source: '/ai/:path*',
        destination: 'http://localhost:8000/ai/:path*',
      },
      {
        source: '/ws/:path*',
        destination: 'http://localhost:8000/ws/:path*',
      },
    ];
  },
};

export default nextConfig;
