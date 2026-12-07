import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is off: the Next.js docs say it requires the Node.js runtime,
  // and this project runs Next.js on Bun. The app is fully client-side, so it
  // gains nothing from server caching.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
