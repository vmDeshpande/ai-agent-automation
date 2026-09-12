/** @type {import('next').NextConfig} */

/* Backend internal URL for server-side proxying.
 *
 * IMPORTANT: this is a SERVER-ONLY variable. It is read by Next.js at
 * build time inside `next.config.js`, which runs in Node, NOT in the
 * browser. As a result it is safe to point at a Docker-internal
 * hostname such as `http://backend:5000` because only the Next.js
 * server (running inside the `frontend` container) ever resolves it.
 *
 * The browser instead sees same-origin URLs:
 *   - /api/*    → rewritten by Next.js → BACKEND_INTERNAL_URL/api/*
 *   - /socket.io/* → rewritten by Next.js → BACKEND_INTERNAL_URL/socket.io/*
 *
 * This means:
 *   1. The browser no longer needs to know the backend hostname or
 *      port. The app works behind any reverse proxy (nginx, Caddy,
 *      Cloudflare, custom domain) with no rebuild.
 *   2. Browser-facing NEXT_PUBLIC_* variables are no longer needed
 *      for API routing.
 *   3. Local development still works: when BACKEND_INTERNAL_URL is
 *      unset, the rewrites fall back to http://localhost:5000, which
 *      is where the backend listens by default. */
const backendInternalUrl = process.env.BACKEND_INTERNAL_URL || 'http://localhost:5000';

/* Content-Security-Policy for the Next.js frontend.
 *
 * - style-src includes 'unsafe-inline' because React renders inline
 *   style attributes (style={{}} props) throughout the application,
 *   and Tailwind's JIT generates @tailwind directives that rely on
 *   inline style injection in dev. In production this is acceptably
 *   narrow compared to script-src.
 * - img-src allows data: for inline base64 images and blob: for
 *   object URLs generated client-side.
 * - connect-src self covers the /api/* rewrites to backend and the
 *   same-origin /socket.io/* WebSocket upgrade.
 *   https://api.github.com is added to permit read-only GitHub Releases
 *   API calls for the in-app update-notification feature — no user data
 *   or telemetry is sent in these requests.
 * - frame-ancestors 'none' prevents the app from being embedded
 *   in an iframe (clickjacking protection). */
const connectDomains = process.env.NEXT_PUBLIC_CONNECT_DOMAINS
  ? ` 'self' https://api.github.com ${process.env.NEXT_PUBLIC_CONNECT_DOMAINS}`
  : " 'self' https://api.github.com";

const cspHeader = [
  "default-src 'self'",
  `style-src 'self' 'unsafe-inline'`,
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src ${connectDomains}`,
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-src 'self'",
  "child-src 'none'",
  "manifest-src 'self'",
  "prefetch-src 'self'",
].join('; ');

const nextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendInternalUrl}/api/:path*`,
      },
      {
        source: '/socket.io/:path*',
        destination: `${backendInternalUrl}/socket.io/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), payment=(), geolocation=(), interest-cohort=()',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
