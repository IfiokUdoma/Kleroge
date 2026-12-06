import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: { default: 'Kleroge — Where Ownership Begins', template: '%s | Kleroge' },
  description: 'Browse reviewed property listings and manage your real estate submissions on Kleroge.',
  icons: { icon: '/kleroge-icon.png' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><AuthProvider>{children}</AuthProvider></body></html>;
}
