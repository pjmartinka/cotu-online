import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/m-plus-rounded-1c/latin-400.css";
import "@fontsource/m-plus-rounded-1c/latin-700.css";
import "@fontsource/m-plus-rounded-1c/latin-800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "COTU",
  description: "A little model of Portland to explore.",
};

export const viewport: Viewport = { themeColor: "#dbe2de" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
