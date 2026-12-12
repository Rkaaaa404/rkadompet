import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "rkadompet",
    short_name: "rkadompet",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F1E5",
    theme_color: "#1F2A5C",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
