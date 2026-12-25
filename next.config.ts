import type { NextConfig } from "next";

// GitHub Pages serves the site from /cotu-online/, while your own computer
// serves it from /. The deploy workflow sets this; locally it stays empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export", // plain files, no server needed
  basePath,
};

export default nextConfig;
