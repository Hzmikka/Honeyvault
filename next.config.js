/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/checklist", destination: "/checklist/index.html" }];
  },
};

module.exports = nextConfig;
