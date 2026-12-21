import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Contesto Netlify del deploy (production / deploy-preview / branch-deploy / dev), impostato dalla piattaforma
  // durante la build e scritto nel bundle: il form contatti invia email vere solo con "production" + dominio canonico
  // (lib/contact/delivery-gate.ts). Valore non segreto; in build locali resta vuoto → invio disattivato.
  env: { NETLIFY_BUILD_CONTEXT: process.env.CONTEXT ?? "" },
  partialPrefetching: true,
  // il CSS del sito (circa 12 KB) va dentro l'HTML: niente richiesta che blocca il primo rendering
  experimental: { inlineCss: true },
  images: { loader: "custom", loaderFile: "./lib/image-loader.ts" },
  // vecchio slug della Suite Deluxe (era family-suite): i link già in giro continuano a funzionare
  async redirects() {
    return [
      { source: "/camere/family-suite", destination: "/camere/suite-deluxe", permanent: true },
      { source: "/en/camere/family-suite", destination: "/en/camere/suite-deluxe", permanent: true },
    ];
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
