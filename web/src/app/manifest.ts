import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

// Lets owners tap "Add to Home Screen" and open the app like a phone app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.name,
    description: brand.tagline.es,
    start_url: "/home",
    display: "standalone",
    background_color: "#f4f6f5",
    theme_color: brand.primaryColor,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
