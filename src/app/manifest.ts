import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bakiye · Kişisel Finans ve Portföy Merkezi",
    short_name: "Bakiye",
    description:
      "BIST, ABD hisseleri, kripto, TEFAS fonları, banka nakitleri, bütçe, taksit ve kumbara hedefleriniz tek ekranda.",
    start_url: "/",
    display: "standalone",
    background_color: "#070A13",
    theme_color: "#111528",
    lang: "tr",
    icons: [
      {
        src: "/icon-dark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-dark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
