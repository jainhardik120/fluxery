import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  logging: {
    browserToTerminal: true,
  },
  transpilePackages: [
    '@fluxery/design-system',
    '@fluxery/core',
    '@fluxery/inngest',
    '@fluxery/plugins',
    '@fluxery/schemas',
    '@fluxery/ui',
  ],
};

export default nextConfig;
