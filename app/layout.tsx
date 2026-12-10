import type { Metadata, Viewport } from 'next';
import {
  Fraunces,
  IBM_Plex_Mono,
  Noto_Sans_Sinhala,
  Noto_Sans_Tamil,
  Plus_Jakarta_Sans,
  Public_Sans,
} from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-fraunces',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-public-sans',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  variable: '--font-jakarta',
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
  title: 'Gov-Copilot — Sri Lankan GovForm Copilot',
  description:
    'Decode Sri Lankan government forms, verify supporting documents before visiting a government office, and generate an office-ready checklist in English, Sinhala, or Tamil.',
  openGraph: {
    title: 'Gov-Copilot — Sri Lankan GovForm Copilot',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist in English, Sinhala, or Tamil.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gov-Copilot — Sri Lankan GovForm Copilot',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist.',
  },
};

export const viewport: Viewport = {
  themeColor: '#0B2545',
  width: 'device-width',
  initialScale: 1,
};

const fontVars = [
  fraunces.variable,
  publicSans.variable,
  jakarta.variable,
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
