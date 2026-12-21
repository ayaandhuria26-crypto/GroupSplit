import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GroupSplit",
    short_name: "GroupSplit",
    description: "Proof of who did what in group projects, plus everything a group needs to finish together.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#4f46e5",
  };
}
