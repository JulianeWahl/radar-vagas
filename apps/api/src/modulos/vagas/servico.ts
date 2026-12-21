import { esquemaAvaliacao, type NovaVaga, type Vaga as VagaContrato } from '@radar/contratos';
import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { normalizarLink } from '../../dominio/link';
import { limparTexto } from '../../dominio/texto';
import type { Vaga } from '../../gerado/prisma/client';
import { ErroApi } from '../../infra/erros';
import type { AvaliarVagas } from '../avaliacao/servico';
import { FONTE_MANUAL } from './fonte-manual';
import type { RepositorioVagas } from './repositorio';

export type ServicoVagas = { adicionar(nova: NovaVaga): Promise<VagaContrato> };

export function criarServicoVagas(
  repositorio: Pick<RepositorioVagas, 'buscarPorUrl' | 'criar'>,
  avaliar: AvaliarVagas,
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
      await avaliar();
      return paraContrato((await repositorio.buscarPorUrl(url)) ?? criada);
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
    ...esquemaAvaliacao.parse({ nota: vaga.nota, motivos: vaga.motivos, avisos: vaga.avisos, descarte: vaga.descarte }),
    salario: vaga.salario,
    pais: vaga.pais,
  };
}
