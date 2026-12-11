/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  if (phase === 'phase-development-server' && !process.env.API_BASE_URL && !process.env.NEXT_PUBLIC_API_URL) {
    process.env.API_BASE_URL = 'http://localhost:5000/api';
  }

  return {
    images: {
      remotePatterns: [
        { protocol: 'https', hostname: 'images.unsplash.com' },
        { protocol: 'https', hostname: 'site-static.ecovacs.com' },
      ],
    },
    async headers() {
      return [{
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      }];
    },
    async redirects() {
      return [
        { source: '/login', destination: '/tai-khoan', permanent: true },
        { source: '/register', destination: '/tai-khoan?mode=register', permanent: true },
      ];
    },
  };
};

export default nextConfig;
