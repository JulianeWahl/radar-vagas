import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";

function cabecalhosDaVercel(): Record<string, string> {
  const vercel = JSON.parse(
    readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"),
  ) as {
    headers: { headers: { key: string; value: string }[] }[];
  };
  return Object.fromEntries(
    vercel.headers.flatMap((regra) =>
      regra.headers.map(({ key, value }) => [key, value]),
    ),
  );
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "../..", "PORTA_");
  const api = `http://127.0.0.1:${env.PORTA_API ?? "3333"}`;
  return {
    plugins: [react(), tailwindcss()],
    // A demonstração pública (npm run build:demo) tem a própria pasta: o currículo fictício só vai para ela.
    // A prévia usa os mesmos cabeçalhos de segurança da Vercel, para os testes pegarem um bloqueio antes da publicação.
    ...(mode === "demo" && {
      publicDir: "publico-demo",
      build: { outDir: "dist-demo" },
      preview: { headers: cabecalhosDaVercel() },
    }),
    server: {
      host: "127.0.0.1",
      port: Number(env.PORTA_SITE ?? "5173"),
      strictPort: true,
      proxy: { "/api": api, "/saude": api },
    },
  };
});
