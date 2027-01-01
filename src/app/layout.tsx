import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/macondo-swash-caps/latin-400.css";
import "./globals.css";

const title = "COTU Online";
const description = "The Center of the Universe";

// Chats show these, and the picture beside this file, when someone sends the link.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_ORIGIN ?? "http://localhost:3000"),
  title,
  description,
  openGraph: { type: "website", siteName: title, title, description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#fcfaf5" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
