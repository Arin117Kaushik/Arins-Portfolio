import type { NextConfig } from "next";

// Set only by .github/workflows/pages.yml: GitHub Pages serves plain files from a folder of the domain.
const base = process.env.NEXT_PUBLIC_BASE;

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(base && { output: "export", basePath: base, trailingSlash: true }),
};

export default nextConfig;
