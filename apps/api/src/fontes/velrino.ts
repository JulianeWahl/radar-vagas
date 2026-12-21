import type { Modelo, Nivel } from '@radar/contratos';
import { detectarNiveis } from '../dominio/classificacao';
import { htmlParaTexto } from '../dominio/texto';
import { ErroFonte } from '../infra/http';
import type { FonteDeVagas, VagaColetada } from './fonte';
import { buscarIssues, type Issue } from './github';

const REPOSITORIO = 'velrino/jobs';

const NIVEL_DA_ETIQUETA: Record<string, Nivel> = {
  'level:intern': 'estagio',
  'level:entry-level': 'inicial',
  'level:junior': 'junior',
};
const MODELO_DA_ETIQUETA: Record<string, Modelo> = {
  'work:remote': 'remoto',
  'work:hybrid': 'hibrido',
  'work:on-site': 'presencial',
};

/** Repositório com milhares de vagas de várias áreas e só um resumo de cada uma. Lê apenas o GitHub. */
export const fonteVelrino: FonteDeVagas = {
  id: 'velrino',
  async buscar() {
    // O GitHub só combina etiquetas com "e", então cada nível é uma consulta.
    const buscas = await Promise.all(
      Object.keys(NIVEL_DA_ETIQUETA).map((nivel) => buscarIssues(REPOSITORIO, ['role:engineering', 'region:brazil', nivel])),
    );
    const issues = new Map(buscas.flatMap((b) => b.issues).map((issue) => [issue.number, issue]));
    const vagas = [...issues.values()].filter((i) => i.pull_request === undefined).flatMap((i) => converter(i) ?? []);
    // Sem isso, etiquetas renomeadas pareceriam "todas as vagas encerraram".
    if (vagas.length === 0) {
      throw new ErroFonte('formato', 'A fonte respondeu sem nenhuma vaga reconhecível. O formato pode ter mudado.');
    }
    return { vagas, completa: buscas.every((b) => b.completa) };
  },
};

function converter(issue: Issue): VagaColetada | null {
  const secoes = separarSecoes(issue.body_html ?? '');
  const titulo = secoes.get('Job title');
  if (!titulo) return null;

  const tags = issue.labels.map((l) => l.name);
  const daEtiqueta = tags.flatMap((tag) => NIVEL_DA_ETIQUETA[tag] ?? []);
  const publicada = secoes.get('Published on') ?? '';
  const descricao = ['Responsibilities', 'Requirements', 'Compensation', 'Application and working conditions']
    .flatMap((nome) => (secoes.has(nome) ? [`${nome}\n${secoes.get(nome)}`] : []))
    .join('\n\n');

  return {
    idExterno: String(issue.number),
    url: issue.html_url,
    urlCandidatura: /https?:\/\/[^\s)]+/.exec(secoes.get('Original posting and application') ?? '')?.[0] ?? null,
    titulo,
    empresa: secoes.get('Company') ?? null,
    local: secoes.get('Eligible location') ?? null,
    modelo: tags.map((tag) => MODELO_DA_ETIQUETA[tag]).find((modelo) => modelo !== undefined) ?? null,
    niveis: [...new Set([...daEtiqueta, ...detectarNiveis(titulo)])],
    tags,
    descricao,
    resumida: true,
    // Meio-dia: à meia-noite UTC, no Brasil ainda é o dia anterior.
    publicadaEm: new Date(/^\d{4}-\d{2}-\d{2}$/.test(publicada) ? `${publicada}T12:00:00Z` : issue.created_at),
  };
}

function separarSecoes(html: string): Map<string, string> {
  const partes = html.split(/<h2[^>]*>([^<]*)<\/h2>/);
  const secoes = new Map<string, string>();
  for (let i = 1; i < partes.length; i += 2) {
    const texto = htmlParaTexto(partes[i + 1] ?? '');
    if (texto) secoes.set((partes[i] ?? '').trim(), texto);
  }
  return secoes;
}
