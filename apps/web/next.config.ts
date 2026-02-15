import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  logging: false,
  transpilePackages: ['@hardik-jain/ui', '@hardik-jain/workflow-editor'],
};

export default nextConfig;
