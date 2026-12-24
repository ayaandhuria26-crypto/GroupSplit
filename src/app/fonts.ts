import { Archivo } from "next/font/google";

// Downloaded once when the site is built, then served from our own domain.
// The width axis gives headings their wide letters from the same font file.
export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });
