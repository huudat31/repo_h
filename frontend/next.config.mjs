/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  const isDev = phase === 'phase-development-server';
  if (isDev && !process.env.API_BASE_URL && !process.env.NEXT_PUBLIC_API_URL) {
    process.env.API_BASE_URL = 'http://localhost:5000/api';
  }

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https:",
    "frame-src 'self' https://www.youtube-nocookie.com",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  const securityHeaders = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    { key: 'Content-Security-Policy', value: csp },
    ...(!isDev
      ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
      : []),
  ];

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
        headers: securityHeaders,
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
