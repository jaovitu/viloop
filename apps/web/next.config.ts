import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@viloop/shared', '@viloop/video'],
};

export default nextConfig;
