import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

/** What phones need to put the site on the home screen as if it were an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "COTU Online",
    short_name: "COTU",
    id: base,
    start_url: base,
    scope: base,
    display: "standalone",
    background_color: "#fcfaf5",
    theme_color: "#fcfaf5",
    icons: [
      { src: `${base}icons/192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}icons/512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}icons/full-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
