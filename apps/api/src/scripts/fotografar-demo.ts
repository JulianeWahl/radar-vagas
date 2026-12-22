// Tira uma "foto" da API rodando com os dados fictícios e grava em apps/web/src/demo/fotografia.json,
// para a demonstração pública funcionar sem API e sem banco.
// Uso: com o banco radar_demo preenchido por npm run demo e a API dele no ar,
//   npm run demo:fotografar -w @radar/api -- http://127.0.0.1:3334
// Recusa qualquer API cujo perfil não seja o da Juliane Demo: assim, os seus dados nunca entram na foto.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  esquemaCandidatura,
  esquemaColetas,
  esquemaCurriculos,
  esquemaListaCandidaturas,
  esquemaListaEmpresas,
  esquemaListaVagas,
  esquemaPreparacao,
  esquemaRespostaPerfil,
  esquemaRespostasSalvas,
  esquemaTop,
  esquemaVaga,
  type Lista,
} from "@radar/contratos";
import { z } from "zod";

const API = process.argv[2] ?? "";
const NOME_DEMO = "Juliane Demo";
const DOMINIOS_FICTICIOS =
  /^https?:\/\/([\w-]+\.)*(example\.(com|org|net)|exemplo\.test)(:\d+)?(\/|$)/;

if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(API) || API.endsWith(":3333")) {
  console.error(
    "Informe a API da demonstração, como http://127.0.0.1:3334. A porta 3333 é a do seu radar de verdade.",
  );
  process.exit(1);
}

async function pedir<T>(
  caminho: string,
  esquema: z.ZodType<T>,
  corpo?: unknown,
): Promise<T> {
  const resposta = await fetch(API + caminho, {
    method: corpo === undefined ? "GET" : "POST",
    ...(corpo !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!resposta.ok) throw new Error(`${caminho} respondeu ${resposta.status}.`);
  return esquema.parse(await resposta.json());
}

const { perfil } = await pedir("/api/perfil", esquemaRespostaPerfil);
if (perfil?.nome !== NOME_DEMO) {
  console.error(
    `Esta API não é a da demonstração: o perfil não é o da ${NOME_DEMO}. Nada foi gravado.`,
  );
  process.exit(1);
}

// Uma empresa acompanhada e uma resposta salva, para as telas Empresas e Perfil não ficarem vazias.
const top = await pedir("/api/top", esquemaTop);
const primeira = top.vagas[0];
if (primeira)
  await pedir("/api/empresas/acompanhar", z.unknown(), { vagaId: primeira.id });
const salvas = await pedir("/api/respostas-salvas", esquemaRespostasSalvas);
if (salvas.respostas.length === 0) {
  await pedir("/api/respostas-salvas", z.unknown(), {
    pergunta: "Você tem disponibilidade para começar em quanto tempo?",
    texto: "Posso começar em duas semanas.",
  });
}

// Todas as vagas: as três listas, sem filtro de data, com os grupos abertos.
const ids = new Set<number>();
for (const lista of ["fila", "puladas", "descartadas"] satisfies Lista[]) {
  for (let pagina = 1; ; pagina++) {
    const pedaco = await pedir(
      `/api/vagas?lista=${lista}&dias=todas&pagina=${pagina}`,
      esquemaListaVagas,
    );
    for (const vaga of pedaco.itens) {
      ids.add(vaga.id);
      if (vaga.maisNoGrupo > 0) {
        const grupo = await pedir(
          `/api/vagas?lista=${lista}&dias=todas&grupo=${encodeURIComponent(vaga.grupo)}`,
          esquemaListaVagas,
        );
        for (const outra of grupo.itens) ids.add(outra.id);
      }
    }
    if (pagina >= pedaco.paginas) break;
  }
}
const lista = await pedir("/api/candidaturas", esquemaListaCandidaturas);
const candidaturas = await Promise.all(
  lista.itens.map((c) =>
    pedir(`/api/candidaturas/${c.id}`, esquemaCandidatura),
  ),
);
for (const c of candidaturas) ids.add(c.vagaId);

const vagas = await Promise.all(
  [...ids]
    .sort((a, b) => a - b)
    .map((id) => pedir(`/api/vagas/${id}`, esquemaVaga)),
);
const respostas: Record<
  number,
  {
    pt: z.infer<typeof esquemaPreparacao>;
    en: z.infer<typeof esquemaPreparacao>;
  }
> = {};
for (const vaga of vagas.filter((v) => v.situacao === "nova")) {
  respostas[vaga.id] = {
    pt: await pedir(
      `/api/vagas/${vaga.id}/respostas?idioma=pt`,
      esquemaPreparacao,
    ),
    en: await pedir(
      `/api/vagas/${vaga.id}/respostas?idioma=en`,
      esquemaPreparacao,
    ),
  };
}

const fotografia = {
  tiradaEm: new Date().toISOString(),
  perfil,
  curriculos: await pedir("/api/curriculos", esquemaCurriculos),
  vagas,
  respostas,
  candidaturas,
  empresas: await pedir("/api/empresas", esquemaListaEmpresas),
  respostasSalvas: await pedir("/api/respostas-salvas", esquemaRespostasSalvas),
  coletas: await pedir("/api/coletas/ultimas", esquemaColetas),
};

// Segunda trava: todo link da foto aponta para um domínio fictício.
const links = JSON.stringify(fotografia).match(/https?:\/\/[^"\s)\\]+/g) ?? [];
// A lista curada de empresas (empresas.json, já no Git) é pública e faz parte do projeto: os links dela podem entrar.
const curada = readFileSync(
  resolve(import.meta.dirname, "../../../../empresas.json"),
  "utf8",
);
const reais = links.filter(
  (link) => !DOMINIOS_FICTICIOS.test(link) && !curada.includes(`"${link}"`),
);
if (reais.length > 0) {
  const dominios = [
    ...new Set(
      reais.map((link) => link.replace(/^(https?:\/\/[^/]+).*/, "$1")),
    ),
  ];
  console.error(
    `A foto tem ${reais.length} link(s) fora dos domínios fictícios (${dominios.join(", ")}). Nada foi gravado.`,
  );
  process.exit(1);
}

const destino = resolve(
  import.meta.dirname,
  "../../../web/src/demo/fotografia.json",
);
writeFileSync(destino, `${JSON.stringify(fotografia, null, 1)}\n`);
console.log(
  `Foto gravada: ${vagas.length} vagas, ${candidaturas.length} candidaturas, ${Object.keys(respostas).length} vagas com respostas.`,
);
