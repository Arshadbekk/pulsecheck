import type { NextConfig } from 'next';
const config: NextConfig = { poweredByHeader: false, async headers() {
        return [{ source: '/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), accelerometer=(self), gyroscope=(self), microphone=(), geolocation=()' }, { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }] }, { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
    } };
export default config;
