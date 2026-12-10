import type { MetadataRoute } from "next";
import { getRequestDictionary } from "@/lib/i18n/locale";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const dict = await getRequestDictionary();
  return {
    name: "NutriLens",
    short_name: "NutriLens",
    description: dict.meta.description,
    start_url: "/home",
    display: "standalone",
    orientation: "portrait",
    background_color: "#09090B",
    theme_color: "#09090B",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
