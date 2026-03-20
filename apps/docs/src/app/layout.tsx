import { JetBrains_Mono, Space_Grotesk, Work_Sans } from 'next/font/google';

import { Banner, Head } from 'nextra/components';
import { getPageMap } from 'nextra/page-map';
import { Footer, Layout, Navbar } from 'nextra-theme-docs';

import './globals.css';
import 'nextra-theme-docs/style.css';

import type { Metadata } from 'next';

const sans = Work_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

const display = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  description:
    'Package documentation for the Flow Editor monorepo, covering the core runtime, UI, schemas, plugins, and Inngest backend integration.',
  metadataBase: new URL('https://flow-editor-docs.local'),
  title: {
    default: 'Workflow Editor Docs',
    template: '%s | Workflow Editor Docs',
  },
};

const banner = (
  <Banner storageKey="workflow-editor-docs">
    Internal docs scaffold for the workflow editor packages.
  </Banner>
);

const navbar = <Navbar logo={<strong>Workflow Editor</strong>} />;

const footer = <Footer>MIT {new Date().getFullYear()} © Flow Editor.</Footer>;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html dir="ltr" lang="en" suppressHydrationWarning>
      <Head />
      <body className={`${sans.variable} ${display.variable} ${mono.variable}`}>
        <Layout
          banner={banner}
          docsRepositoryBase="https://github.com/jainhardik120/flow-editor/tree/main/apps/docs/src/content"
          editLink="Edit this page"
          footer={footer}
          navbar={navbar}
          pageMap={await getPageMap()}
          sidebar={{ defaultMenuCollapseLevel: 1 }}
          toc={{ backToTop: true }}
        >
          {children}
        </Layout>
      </body>
    </html>
  );
}
