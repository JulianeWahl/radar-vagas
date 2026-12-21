import type { NovaVaga, Vaga as VagaContrato } from '@radar/contratos';
import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { normalizarLink } from '../../dominio/link';
import { limparTexto } from '../../dominio/texto';
import type { Vaga } from '../../gerado/prisma/client';
import { ErroApi } from '../../infra/erros';
import type { RepositorioVagas } from './repositorio';

export const FONTE_MANUAL = 'manual';

export type ServicoVagas = { adicionar(nova: NovaVaga): Promise<VagaContrato> };

export function criarServicoVagas(
  repositorio: Pick<RepositorioVagas, 'buscarPorUrl' | 'criar'>,
): ServicoVagas {
  return {
    async adicionar(nova) {
      const url = normalizarLink(nova.url);
      if (await repositorio.buscarPorUrl(url)) throw vagaRepetida();

      const titulo = limparTexto(nova.titulo);
      const criada = await repositorio.criar(FONTE_MANUAL, {
        idExterno: url,
        url,
        titulo,
        empresa: limparTexto(nova.empresa ?? '') || null,
        local: null,
        modelo: detectarModelo(titulo),
        niveis: detectarNiveis(titulo),
        tags: [],
        descricao: limparTexto(nova.descricao),
        publicadaEm: null,
      });
      if (!criada) throw vagaRepetida();
      return paraContrato(criada);
    },
  };
}

function vagaRepetida(): ErroApi {
  return new ErroApi(409, 'VAGA_REPETIDA', 'Uma vaga com este link já está no radar.');
}

function paraContrato(vaga: Vaga): VagaContrato {
  return {
    id: vaga.id,
    fonte: vaga.fonte,
    url: vaga.url,
    titulo: vaga.titulo,
    empresa: vaga.empresa,
    local: vaga.local,
    modelo: vaga.modelo,
    niveis: vaga.niveis,
    tags: vaga.tags,
    descricao: vaga.descricao,
    publicadaEm: vaga.publicadaEm?.toISOString() ?? null,
    criadaEm: vaga.criadaEm.toISOString(),
    situacao: vaga.situacao,
  };
}
