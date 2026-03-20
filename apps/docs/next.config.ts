import nextra from 'nextra';

import type { NextConfig } from 'next';

const withNextra = nextra({});

const nextConfig: NextConfig = {
  logging: false,
  turbopack: {
    resolveAlias: {
      'next-mdx-import-source-file': './src/mdx-components.tsx',
    },
  },
};

export default withNextra(nextConfig);
