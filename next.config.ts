import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Genera .next/standalone: un server.js con solo las dependencias necesarias, para la imagen Docker.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // En desarrollo Next escribe en la terminal los argumentos de cada server action: saldrían contraseñas y API keys
  logging: { serverFunctions: false },
  // Las imágenes de productos (hasta 2 MB), el Excel de importación (hasta 5 MB) y los documentos del expediente
  // (hasta 10 MB) pasan por server actions, cuyo tope por defecto es 1 MB. El proxy guarda en memoria el body de
  // cada petición hasta 10 MB por defecto: se sube igual para que no corte un archivo de 10 MB más el multipart
  experimental: {
    serverActions: { bodySizeLimit: "11mb" },
    proxyClientMaxBodySize: "11mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
