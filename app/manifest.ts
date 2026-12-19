import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MetamorphIA",
    short_name: "MetamorphIA",
    description: "Organize turmas, acompanhe alunos e crie planos educacionais individualizados.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fffdfa",
    theme_color: "#433f3f",
    icons: [192, 512].map(size => ({
      src: "/app-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
