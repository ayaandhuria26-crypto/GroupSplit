import type { MetadataRoute } from "next";

const icon192 = { src: "/icon-192.png", sizes: "192x192", type: "image/png" };

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/projects",
    name: "GroupSplit",
    short_name: "GroupSplit",
    description: "Proof of who did what in group projects, plus everything a group needs to finish together.",
    lang: "en",
    categories: ["education", "productivity"],
    start_url: "/projects",
    scope: "/",
    display: "standalone",
    background_color: "#ffd61f",
    theme_color: "#ffd61f",
    icons: [
      icon192,
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Listed when someone holds or right-clicks the app's icon.
    shortcuts: [
      { name: "New project", url: "/projects/new", icons: [icon192] },
      { name: "Join with a code", url: "/join", icons: [icon192] },
    ],
  };
}
