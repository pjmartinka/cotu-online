import type { NextConfig } from "next";

// Without a domain of its own, the site is served from /cotu-online/. The deploy
// workflow sets this; locally it stays empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export", // plain files, no server needed
  basePath,
};

export default nextConfig;
