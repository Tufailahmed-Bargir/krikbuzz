import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Krikbuzz Live",
    short_name: "Krikbuzz",
    description: "Live cricket scores and predictions",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f5f0",
    theme_color: "#f8f5f0",
    icons: [192, 512].map((size) => ({
      src: "/icons/" + size,
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
