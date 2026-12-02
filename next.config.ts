import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse', 'pdfkit'],
  outputFileTracingIncludes: {
    '/api/analyses/*/pdf': ['./node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-{400,700}-normal.woff'],
  },
};

export default nextConfig;
