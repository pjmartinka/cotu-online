import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/macondo-swash-caps/latin-400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "COTU, Center of the Universe",
  description: "A hand-drawn Portland to explore.",
};

export const viewport: Viewport = { themeColor: "#fcfaf5" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
