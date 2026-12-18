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
    background_color: "#101214",
    theme_color: "#101214",
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [
          {
            name: "photos",
            accept: ["image/jpeg", "image/png", "image/webp", ".jpg", ".jpeg", ".png", ".webp"],
          },
        ],
      },
    },
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
