import { Geist, Geist_Mono, JetBrains_Mono } from 'next/font/google';

import './globals.css';
import { Toaster } from '@fluxery/design-system/components/sonner';
import { CookiesProvider } from 'next-client-cookies/server';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { ThemeProvider } from '@/components/theme-provider';
import ThemeSetter from '@/components/theme-setter';
import { TRPCReactProvider } from '@/server/react';

import type { Metadata } from 'next';

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-sans' });

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Flow Editor',
  description: 'Durable workflow editor using Inngest',
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html className={jetbrainsMono.variable} lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <CookiesProvider>
          <NuqsAdapter>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              disableTransitionOnChange
              enableSystem
            >
              <ThemeSetter />
              <TRPCReactProvider>{children}</TRPCReactProvider>
              <Toaster />
            </ThemeProvider>
          </NuqsAdapter>
        </CookiesProvider>
      </body>
    </html>
  );
}
