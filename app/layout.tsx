import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RajaSeva — Sri Lankan GovForm Copilot',
  description:
    'Decode Sri Lankan government forms, verify supporting documents before visiting a government office, and generate an office-ready checklist in English, Sinhala, Tamil, or Singlish.',
  openGraph: {
    title: 'RajaSeva — Sri Lankan GovForm Copilot',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist in English, Sinhala, Tamil, or Singlish.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RajaSeva — Sri Lankan GovForm Copilot',
    description:
      'Decode Sri Lankan government forms, verify supporting documents, and generate an office-ready checklist.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&family=Public+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#F8FAFC] text-[#0F172A] selection:bg-[#D97706]/20 selection:text-[#0F2942]"
      >
        {children}
      </body>
    </html>
  );
}
