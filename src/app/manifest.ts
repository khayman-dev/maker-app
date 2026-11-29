import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { theme } from "@/config/theme";

/**
 * PWA manifest: the home screen install settings (MOB-1).
 * Name and description come from brand.ts so a rename needs no code change.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: brand.displayName,
    short_name: brand.shortName,
    description: brand.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: theme.backgroundColor,
    theme_color: theme.themeColor,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
