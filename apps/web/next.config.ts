import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  logging: false,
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
