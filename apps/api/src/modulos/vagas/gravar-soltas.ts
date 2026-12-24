import { IDADE_MAXIMA_DA_COLETA } from '@radar/contratos';
import { inicioDoDia } from '../../dominio/idade';
import { normalizarLink } from '../../dominio/link';
import {
  chaveDoCargo,
  DIAS_PARA_COMPARAR_TEXTO,
  normalizarTitulo,
  SIMILARIDADE_MINIMA,
  similaridade,
} from '../../dominio/repetidas';
import type { VagaColetada } from '../../fontes/fonte';
import type { Prisma } from '../../gerado/prisma/client';
import { dadosDoAnuncio, mudou } from './repositorio';

export type ResumoGravacao = { novas: number; atualizadas: number; semMudanca: number };

/**
 * Grava vagas que chegam soltas, uma mensagem por vez: alertas por e-mail e grupos do Telegram.
 * Diferente da coleta do GitHub, nunca marca vaga como encerrada, porque a fonte não traz a lista completa.
 * A mesma vaga já vista em outra fonte vira só mais uma origem. É a mesma quando tem, nesta ordem:
 * a mesma empresa e o mesmo título; o mesmo link, normalizado e sem rastreio; ou, se falta a empresa em um dos dois,
 * o mesmo título e um texto mais de 90% parecido, postado até 7 dias antes ou depois.
 */
export async function gravarVagasSoltas(
  tx: Prisma.TransactionClient,
  fonte: string,
  vagas: VagaColetada[],
  agora: Date,
): Promise<ResumoGravacao> {
  const resumo: ResumoGravacao = { novas: 0, atualizadas: 0, semMudanca: 0 };
  const existentes = new Map(
    (await tx.vaga.findMany({ where: { fonte, idExterno: { in: vagas.map((v) => v.idExterno) } } })).map((v) => [v.idExterno, v]),
  );
  // Para achar a mesma vaga vinda de outra fonte: mesma empresa e mesmo título.
  const porCargo = new Map<string, { id: number; fonte: string }>();
  for (const vaga of await tx.vaga.findMany({
    where: { empresa: { not: null } },
    select: { id: true, fonte: true, empresa: true, titulo: true },
    orderBy: { id: 'asc' },
  })) {
    const chave = chaveDoCargo(vaga.empresa, vaga.titulo);
    if (chave && !porCargo.has(chave)) porCargo.set(chave, vaga);
  }
  const limite = inicioDoDia(IDADE_MAXIMA_DA_COLETA, agora);

  // Por link: o anúncio e o link de candidatura, normalizados, porque cada grupo cola o link com um rastreio diferente.
  const porLink = new Map<string, { id: number; fonte: string }>();
  const guardarLinks = (vaga: { id: number; fonte: string }, links: (string | null)[]) => {
    for (const link of links) {
      const chave = chaveDoLink(link);
      if (chave && !porLink.has(chave)) porLink.set(chave, vaga);
    }
  };
  for (const vaga of await tx.vaga.findMany({ select: { id: true, fonte: true, url: true, urlCandidatura: true }, orderBy: { id: 'asc' } })) {
    guardarLinks(vaga, [vaga.url, vaga.urlCandidatura]);
  }

  // Por texto: só as vagas postadas perto das que chegaram agora.
  const dataDe = (vaga: VagaColetada) => vaga.publicadaEm ?? agora;
  const maisAntiga = Math.min(agora.getTime(), ...vagas.map((v) => dataDe(v).getTime()));
  const janela = DIAS_PARA_COMPARAR_TEXTO * 86_400_000;
  const recentes: Recente[] = (
    await tx.vaga.findMany({
      where: { data: { gte: new Date(maisAntiga - janela) } },
      select: { id: true, fonte: true, empresa: true, titulo: true, descricao: true, data: true },
      orderBy: { id: 'asc' },
    })
  ).map((v) => ({ ...v, tituloNormalizado: normalizarTitulo(v.titulo) }));
  const parecida = (coletada: VagaColetada) => {
    const titulo = normalizarTitulo(coletada.titulo);
    const data = dataDe(coletada).getTime();
    return recentes.find(
      (v) =>
        (v.empresa === null || coletada.empresa === null) &&
        v.tituloNormalizado === titulo &&
        Math.abs(v.data.getTime() - data) <= janela &&
        similaridade(v.descricao, coletada.descricao) > SIMILARIDADE_MINIMA,
    );
  };

  for (const coletada of vagas) {
    const atual = existentes.get(coletada.idExterno);
    if (atual) {
      if (mudou(atual, coletada)) resumo.atualizadas++;
      else resumo.semMudanca++;
      // Só campos do anúncio: a situação é decisão da usuária e nunca entra no update.
      await tx.vaga.update({ where: { id: atual.id }, data: { ...dadosDoAnuncio(coletada), vistaEm: agora, encerradaEm: null } });
      continue;
    }
    const chave = chaveDoCargo(coletada.empresa, coletada.titulo);
    const mesma =
      (chave ? porCargo.get(chave) : undefined) ??
      // Só o link de candidatura: o do anúncio é o da mensagem, igual para as várias vagas de uma mensagem só.
      porLink.get(chaveDoLink(coletada.urlCandidatura) ?? '') ??
      parecida(coletada);
    if (mesma) {
      resumo.semMudanca++;
      // Mesma fonte com outro id (o local mudou, por exemplo): é a mesma vaga, só foi vista de novo.
      if (mesma.fonte !== fonte) {
        await tx.origemVaga.upsert({
          where: { vagaId_fonte: { vagaId: mesma.id, fonte } },
          create: { vagaId: mesma.id, fonte, url: coletada.url, vistaEm: agora },
          update: { url: coletada.url, vistaEm: agora },
        });
      }
      await tx.vaga.update({ where: { id: mesma.id }, data: { vistaEm: agora } });
      continue;
    }
    if (coletada.publicadaEm && coletada.publicadaEm < limite) continue;
    resumo.novas++;
    const criada = await tx.vaga.create({
      data: {
        ...dadosDoAnuncio(coletada),
        ...(coletada.publicadaEm && { data: coletada.publicadaEm }),
        fonte,
        idExterno: coletada.idExterno,
        vistaEm: agora,
      },
    });
    if (chave) porCargo.set(chave, { id: criada.id, fonte });
    guardarLinks(criada, [criada.url, criada.urlCandidatura]);
    recentes.push({ ...criada, tituloNormalizado: normalizarTitulo(criada.titulo) });
  }
  return resumo;
}

type Recente = { id: number; fonte: string; empresa: string | null; titulo: string; descricao: string; data: Date; tituloNormalizado: string };

function chaveDoLink(link: string | null): string | null {
  if (!link || !URL.canParse(link)) return null;
  return normalizarLink(link);
}

/** A vaga já no radar com este link, como anúncio ou como link de candidatura. */
export function mesmoLink(
  tx: Prisma.TransactionClient,
  link: string | null,
): Promise<{ id: number; fonte: string } | null> {
  if (link === null) return Promise.resolve(null);
  return tx.vaga.findFirst({
    where: { OR: [{ url: link }, { urlCandidatura: link }] },
    select: { id: true, fonte: true },
    orderBy: { id: 'asc' },
  });
}
