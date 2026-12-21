import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Krikbuzz Live",
    short_name: "Krikbuzz",
    description: "Live cricket scores and predictions",
    start_url: "/",
    display: "standalone",
    background_color: "#081617",
    theme_color: "#081617",
    icons: [192, 512].map((size) => ({
      src: "/icons/" + size,
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
