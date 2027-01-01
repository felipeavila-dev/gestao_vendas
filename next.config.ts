import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Permite abrir o servidor de desenvolvimento por outro aparelho da rede (ex.: celular).
  allowedDevOrigins: ["192.168.2.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // O logotipo do cadastro vai junto na ação do servidor.
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
    // As telas só aparecem depois de carregar o usuário, então a validação de
    // navegação instantânea não se aplica.
    instantInsights: { validationLevel: "manual-warning" },
  },
};

export default nextConfig;
