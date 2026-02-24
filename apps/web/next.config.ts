import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  logging: false,
  transpilePackages: [
    '@hardik-jain/ui',
    '@hardik-jain/workflow-editor-core',
    '@hardik-jain/workflow-editor-inngest-backend',
    '@hardik-jain/workflow-editor-plugins',
    '@hardik-jain/workflow-editor-schemas',
    '@hardik-jain/workflow-editor-ui',
  ],
};

export default nextConfig;
