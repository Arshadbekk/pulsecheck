import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import '@fontsource/noto-sans-malayalam/400.css';
import '@fontsource/noto-sans-malayalam/600.css';
import './globals.css';
export const metadata: Metadata = { title: 'PulseCheck — See your heartbeat.', description: 'An educational camera-based optical pulse experiment by @arshadbekk.', manifest: '/manifest.webmanifest', icons: { icon: '/icons/icon.svg', apple: '/icons/apple.png' }, appleWebApp: { capable: true, statusBarStyle: 'black-translucent' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0a090b' };
export default function Layout({ children }: {
    children: React.ReactNode;
}) {
    return <html lang="en">
    <body>{children}</body>
  </html>;
}
