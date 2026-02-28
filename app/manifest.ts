import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Madurai Clean City",
    short_name: "MCC",
    description: "Civic issue reporting and task tracking for Madurai.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F1EA",
    theme_color: "#0E141B",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml"
      },
      {
        src: "/icons/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      }
    ]
  };
}
