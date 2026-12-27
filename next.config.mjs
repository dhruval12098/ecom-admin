const isDevelopment = process.env.NODE_ENV === 'development';
const origins = [process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001', process.env.NEXT_PUBLIC_SUPABASE_URL]
  .filter(Boolean).map((address) => new URL(address).origin);

// Only our own scripts may run, and only our own backend may be called.
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https: ${origins.join(' ')}`,
  "font-src 'self' data:",
  `connect-src 'self' ${origins.join(' ')}${isDevelopment ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser tests build into their own folder.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  turbopack: { root: import.meta.dirname },
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }
      ]
    }
  ]
}

export default nextConfig
