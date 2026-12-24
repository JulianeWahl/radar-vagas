import { fonteDoQuadro } from '@radar/contratos';
import { z } from 'zod';
import { detectarModelo, detectarNiveis } from '../dominio/classificacao';
import { htmlParaTexto } from '../dominio/texto';
import { buscarJson } from '../infra/http';
import type { FonteDeVagas, VagaColetada } from './fonte';

/** A Job Board API pública e documentada do Greenhouse. Só GET e só a lista de vagas do quadro. */
export const API_GREENHOUSE = 'https://boards-api.greenhouse.io/v1/boards';

const esquemaResposta = z.object({
  jobs: z.array(
    z.object({
      id: z.number().int(),
      title: z.string(),
      absolute_url: z.string(),
      location: z.object({ name: z.string().nullable().optional() }).nullable().optional(),
      updated_at: z.string().nullable().optional(),
      first_published: z.string().nullable().optional(),
      content: z.string().nullable().optional(),
    }),
  ),
});
type VagaDoGreenhouse = z.infer<typeof esquemaResposta>['jobs'][number];

/**
 * Lê todas as vagas abertas de um quadro, com a descrição (content=true). A lista vem inteira, então a busca é
 * "completa": a vaga que sumiu do quadro fechou, e a coleta marca como possivelmente encerrada.
 */
export function criarFonteGreenhouse(quadro: string, empresa: string): FonteDeVagas {
  return {
    id: fonteDoQuadro(quadro),
    async buscar() {
      const { jobs } = await buscarJson(`${API_GREENHOUSE}/${encodeURIComponent(quadro)}/jobs?content=true`, esquemaResposta, {
        tempoLimiteMs: 30_000,
      });
      return { vagas: jobs.map((vaga) => converter(vaga, empresa)), completa: true };
    },
  };
}

function converter(vaga: VagaDoGreenhouse, empresa: string): VagaColetada {
  const local = vaga.location?.name?.trim() || null;
  // A descrição vem como HTML com as entidades escapadas ("&lt;p&gt;"): desfaz o escape antes de virar texto.
  const descricao = htmlParaTexto(desfazerEscape(vaga.content ?? ''));
  const data = new Date(vaga.first_published ?? vaga.updated_at ?? '');
  return {
    idExterno: String(vaga.id),
    url: vaga.absolute_url,
    urlCandidatura: null,
    titulo: vaga.title.trim(),
    empresa,
    local,
    modelo: detectarModelo(vaga.title, local ?? '', descricao),
    niveis: detectarNiveis(vaga.title),
    tags: [],
    descricao,
    resumida: false,
    publicadaEm: Number.isNaN(data.getTime()) ? null : data,
  };
}

function desfazerEscape(texto: string): string {
  return texto
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}
