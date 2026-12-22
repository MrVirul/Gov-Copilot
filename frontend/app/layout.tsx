import type { Metadata, Viewport } from 'next';
import {
  IBM_Plex_Mono,
  Noto_Sans_Sinhala,
  Noto_Sans_Tamil,
  Open_Sans,
} from 'next/font/google';
import './globals.css';

const openSans = Open_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-open-sans',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-plex-mono',
});

const notoSinhala = Noto_Sans_Sinhala({
  subsets: ['sinhala'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-noto-sinhala',
});

const notoTamil = Noto_Sans_Tamil({
  subsets: ['tamil'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-noto-tamil',
});

export const metadata: Metadata = {
  title: 'Gov-Copilot — Smart Gateway to Sri Lankan Government Forms',
  description:
    'Decode Sri Lankan government forms, verify supporting documents before visiting a government office, and generate an office-ready checklist in English, Sinhala, or Tamil.',
  openGraph: {
    title: 'Gov-Copilot — Smart Gateway to Sri Lankan Government Forms',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist in English, Sinhala, or Tamil.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gov-Copilot — Smart Gateway to Sri Lankan Government Forms',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist.',
  },
};

export const viewport: Viewport = {
  themeColor: '#015989',
  width: 'device-width',
  initialScale: 1,
};

const fontVars = [
  openSans.variable,
  plexMono.variable,
  notoSinhala.variable,
  notoTamil.variable,
].join(' ');

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-canvas text-ink selection:bg-accent/20 selection:text-brand"
      >
        {children}
      </body>
    </html>
  );
}
