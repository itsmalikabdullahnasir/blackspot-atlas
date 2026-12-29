import type { NextConfig } from "next";

// Only the GitHub Pages copy sets this. It is built as plain files, without the API and sign-in.
const base = process.env.NEXT_PUBLIC_BASE_PATH;

const nextConfig: NextConfig = {
  ...(base ? { output: "export", basePath: base, images: { unoptimized: true } } : {}),
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
