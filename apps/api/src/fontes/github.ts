import { z } from 'zod';
import { detectarModelo, detectarNiveis } from '../dominio/classificacao';
import { acharLinkDeCandidatura } from '../dominio/link';
import { htmlParaTexto } from '../dominio/texto';
import { buscarJson } from '../infra/http';
import type { FonteDeVagas, VagaColetada } from './fonte';

const POR_PAGINA = 50;
const MAXIMO_DE_PAGINAS = 10;

const esquemaIssues = z.array(
  z.object({
    number: z.number().int(),
    html_url: z.url({ protocol: /^https$/ }),
    title: z.string(),
    // Vem no lugar do Markdown quando se pede o formato "html".
    body_html: z.string().nullish(),
    labels: z.array(z.object({ name: z.string() })),
    created_at: z.iso.datetime(),
    pull_request: z.unknown().optional(),
  }),
);

export type Issue = z.infer<typeof esquemaIssues>[number];

export function criarFonteGitHub(id: string, repositorio: string): FonteDeVagas {
  return {
    id,
    async buscar() {
      const { issues, completa } = await buscarIssues(repositorio);
      return { vagas: issues.filter(ehVaga).map(converterIssue), completa };
    },
  };
}

/** Lê as issues abertas que têm todas as etiquetas pedidas. */
export async function buscarIssues(
  repositorio: string,
  etiquetas: string[] = [],
): Promise<{ issues: Issue[]; completa: boolean }> {
  const issues: Issue[] = [];
  const filtro = etiquetas.length > 0 ? `&labels=${encodeURIComponent(etiquetas.join(','))}` : '';
  for (let pagina = 1; pagina <= MAXIMO_DE_PAGINAS; pagina++) {
    const lidas = await buscarJson(
      `https://api.github.com/repos/${repositorio}/issues?state=open&per_page=${POR_PAGINA}&page=${pagina}${filtro}`,
      esquemaIssues,
      { cabecalhos: { Accept: 'application/vnd.github.html+json' } },
    );
    issues.push(...lidas);
    if (lidas.length < POR_PAGINA) return { issues, completa: true };
  }
  return { issues, completa: false };
}

function ehVaga(issue: Issue): boolean {
  const aviso =
    issue.labels.some((l) => /avisos/i.test(l.name)) ||
    /\b(leia nossas regras|regras para|rules for)\b/i.test(issue.title);
  return issue.pull_request === undefined && !aviso;
}

function converterIssue(issue: Issue): VagaColetada {
  const tags = issue.labels.map((l) => l.name);
  const descricao = htmlParaTexto(issue.body_html ?? '');
  return {
    idExterno: String(issue.number),
    url: issue.html_url,
    urlCandidatura: acharLinkDeCandidatura(descricao),
    ...separarTitulo(issue.title),
    modelo: detectarModelo(issue.title, tags.join(' ')),
    niveis: detectarNiveis(`${issue.title} ${tags.join(' ')}`),
    tags,
    descricao,
    resumida: false,
    publicadaEm: new Date(issue.created_at),
  };
}

// Padrão dos repositórios: "[Local] Cargo na Empresa" ou "[Local] Cargo @ Empresa".
export function separarTitulo(original: string): Pick<VagaColetada, 'titulo' | 'empresa' | 'local'> {
  const partes = /^\s*\[([^\]]*)\]\s*(.+)$/.exec(original);
  const cargo = (partes?.[2] ?? original).trim();
  const local = lerLocal(partes?.[1] ?? '');

  // "Cargo - Empresa" fica sem empresa: o traço também separa partes do próprio cargo.
  const achado =
    /^(.+?)\s+@\s*(\S.*)$/.exec(cargo) ??
    /^(.+)\s(?:na|no)\s+(?!(?:área|area|equipe|time|setor)\s)(\S+(?:\s+\S+){0,3})$/i.exec(cargo);
  const empresa = achado?.[2]?.replace(/[^\p{L}\p{N}.)]+$/u, '');
  if (!achado?.[1] || !empresa) return { titulo: cargo, empresa: null, local };
  return { titulo: achado[1].trim(), empresa, local };
}

function lerLocal(colchetes: string): string | null {
  const local = colchetes
    .replace(/\b(100%\s*)?(remot[oa]|remote|home[ -]?office|h[ií]brid[oa]|presencial|alocad[oa])\b/gi, '')
    .replace(/^[\s\-–/|,]*(em\s+)?|[\s\-–/|,]+$/gi, '');
  // Com número não é lugar: "Tempo Determinado/5 meses".
  return local && !/\d/.test(local) ? local : null;
}
