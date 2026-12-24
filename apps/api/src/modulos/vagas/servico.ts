import {
  esquemaAvaliacao,
  type EdicaoVaga,
  type FiltroVagas,
  type ListaVagas,
  type NovaVaga,
  type Vaga as VagaContrato,
} from '@radar/contratos';
import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { normalizarLink } from '../../dominio/link';
import { limparTexto } from '../../dominio/texto';
import { ErroApi } from '../../infra/erros';
import type { AvaliarVagas } from '../avaliacao/servico';
import { FONTE_MANUAL } from './fonte-manual';
import type { RepositorioVagas, VagaLida } from './repositorio';

export type ServicoVagas = {
  adicionar(nova: NovaVaga): Promise<VagaContrato>;
  listar(filtro: FiltroVagas): Promise<ListaVagas>;
  detalhar(id: number): Promise<VagaContrato>;
  editar(id: number, edicao: EdicaoVaga): Promise<VagaContrato>;
  /** Cola o link numa vaga que entrou sem ele. */
  colarLink(id: number, url: string): Promise<VagaContrato>;
  pular(id: number, motivo: string): Promise<VagaContrato>;
  desfazerPulo(id: number): Promise<VagaContrato>;
};

export function criarServicoVagas(
  repositorio: Omit<RepositorioVagas, 'gravarColetadas'>,
  avaliar: AvaliarVagas,
): ServicoVagas {
  async function exigir(id: number): Promise<VagaLida> {
    const vaga = await repositorio.buscarPorId(id);
    if (!vaga) throw new ErroApi(404, 'VAGA_NAO_ENCONTRADA', 'Essa vaga não existe mais no radar.');
    return vaga;
  }

  return {
    async adicionar(nova) {
      const url = normalizarLink(nova.url);
      if (await repositorio.buscarPorUrl(url)) throw vagaRepetida();

      const criada = await repositorio.criar(FONTE_MANUAL, {
        ...lerLink(url),
        ...lerTitulo(nova.titulo),
        empresa: limparTexto(nova.empresa ?? '') || null,
        local: null,
        tags: [],
        descricao: limparTexto(nova.descricao),
        resumida: false,
        publicadaEm: null,
        urlCandidatura: null,
      });
      if (!criada) throw vagaRepetida();
      await avaliar();
      return paraContrato(await exigir(criada.id));
    },

    async listar(filtro) {
      const pagina = await repositorio.listar(filtro);
      return { ...pagina, pagina: filtro.pagina, itens: pagina.itens.map((v) => ({ ...paraResumo(v), maisNoGrupo: v.maisNoGrupo })) };
    },

    detalhar: async (id) => paraContrato(await exigir(id)),

    async editar(id, edicao) {
      const atual = await exigir(id);
      if (atual.fonte !== FONTE_MANUAL) {
        throw new ErroApi(409, 'VAGA_NAO_EDITAVEL', 'Só dá para editar vagas que você adicionou. As coletadas seguem o anúncio.');
      }
      const url = edicao.url === undefined ? atual.url : normalizarLink(edicao.url);
      if (url !== null && url !== atual.url && (await repositorio.buscarPorUrl(url))) throw vagaRepetida();

      const editada = await repositorio.editar(id, {
        ...(url !== null && lerLink(url)),
        ...(edicao.titulo !== undefined && lerTitulo(edicao.titulo)),
        ...(edicao.empresa !== undefined && { empresa: limparTexto(edicao.empresa) || null }),
        ...(edicao.descricao !== undefined && { descricao: limparTexto(edicao.descricao) }),
      });
      if (!editada) throw vagaRepetida();
      await avaliar();
      return paraContrato(await exigir(id));
    },

    async colarLink(id, link) {
      const atual = await exigir(id);
      if (atual.url !== null) throw new ErroApi(409, 'VAGA_JA_TEM_LINK', 'Esta vaga já tem link.');
      const url = normalizarLink(link);
      if (await repositorio.buscarPorUrl(url)) throw vagaRepetida();
      // Só o link muda: o idExterno da vaga sem link continua o mesmo.
      if (!(await repositorio.editar(id, { url }))) throw vagaRepetida();
      return paraContrato(await exigir(id));
    },

    async pular(id, motivo) {
      if (!(await repositorio.mudarSituacao(id, 'nova', 'pulada', motivo))) {
        await exigir(id);
        throw new ErroApi(409, 'VAGA_JA_DECIDIDA', 'Essa vaga já foi pulada ou autorizada.');
      }
      return paraContrato(await exigir(id));
    },

    async desfazerPulo(id) {
      if (!(await repositorio.mudarSituacao(id, 'pulada', 'nova', null))) {
        await exigir(id);
        throw new ErroApi(409, 'VAGA_NAO_PULADA', 'Essa vaga não está entre as puladas.');
      }
      return paraContrato(await exigir(id));
    },
  };
}

const lerLink = (url: string) => ({ idExterno: url, url });

function lerTitulo(original: string) {
  const titulo = limparTexto(original);
  return { titulo, modelo: detectarModelo(titulo), niveis: detectarNiveis(titulo) };
}

function vagaRepetida(): ErroApi {
  return new ErroApi(409, 'VAGA_REPETIDA', 'Uma vaga com este link já está no radar.');
}

function paraContrato(vaga: VagaLida): VagaContrato {
  return { ...paraResumo(vaga), descricao: vaga.descricao };
}

export function paraResumo(vaga: Omit<VagaLida, 'descricao'>): Omit<VagaContrato, 'descricao'> {
  return {
    id: vaga.id,
    fonte: vaga.fonte,
    url: vaga.url,
    urlCandidatura: vaga.urlCandidatura,
    titulo: vaga.titulo,
    empresa: vaga.empresa,
    local: vaga.local,
    modelo: vaga.modelo,
    niveis: vaga.niveis,
    tags: vaga.tags,
    publicadaEm: vaga.publicadaEm?.toISOString() ?? null,
    criadaEm: vaga.criadaEm.toISOString(),
    encerradaEm: vaga.encerradaEm?.toISOString() ?? null,
    resumida: vaga.resumida,
    grupo: vaga.grupo,
    repetidaDe: vaga.repetidaDe,
    origens: vaga.origens,
    situacao: vaga.situacao,
    candidaturaId: vaga.candidatura?.id ?? null,
    candidaturaStatus: vaga.candidatura?.status ?? null,
    motivoPulo: vaga.motivoPulo,
    salario: vaga.salario,
    pais: vaga.pais,
    ...esquemaAvaliacao.parse({
      nota: vaga.nota,
      motivos: vaga.motivos,
      avisos: vaga.avisos,
      descarte: vaga.descarte,
      afirmativaParaVoce: vaga.afirmativaParaVoce,
      plenoPossivel: vaga.plenoPossivel,
    }),
  };
}
