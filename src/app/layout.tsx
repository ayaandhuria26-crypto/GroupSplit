import type { Metadata, Viewport } from "next";
import { BrowserSetup } from "@/frontend/shared/BrowserSetup";
import { archivo } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "GroupSplit",
  description: "Proof of who did what in group projects, plus everything a group needs to finish together.",
  // A research prototype for test accounts and volunteers, so search engines stay out.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffd61f" },
    { media: "(prefers-color-scheme: dark)", color: "#26262b" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <BrowserSetup />
      </body>
    </html>
  );
}
