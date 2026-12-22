import type { BuscaDaExtensao, PedidoDaExtensao, Perfil, Preenchimento } from '@radar/contratos';
import { mesmaPagina } from '../../dominio/pagina';
import { ErroApi } from '../../infra/erros';
import type { CandidaturaFaltaEnviar, RepositorioExtensao } from './repositorio';

export type ServicoExtensao = {
  buscar(pedido: PedidoDaExtensao): Promise<BuscaDaExtensao>;
};

type LerPerfil = { ler(): Promise<Perfil | null> };
type ListarRespostasSalvas = { listar(): Promise<{ pergunta: string; texto: string }[]> };

export function criarServicoExtensao(
  repositorio: RepositorioExtensao,
  perfis: LerPerfil,
  respostasSalvas: ListarRespostasSalvas,
): ServicoExtensao {
  return {
    async buscar({ url, candidaturaId }) {
      const faltaEnviar = await repositorio.faltaEnviar();
      const escolhida =
        candidaturaId === undefined ? faltaEnviar.find((c) => daPagina(c, url)) : faltaEnviar.find((c) => c.id === candidaturaId);
      if (candidaturaId !== undefined && !escolhida) {
        throw new ErroApi(404, 'CANDIDATURA_NAO_ENCONTRADA', 'Esta candidatura não está mais em Falta enviar.');
      }
      let preenchimento: Preenchimento | null = null;
      if (escolhida) {
        const perfil = await perfis.ler();
        if (!perfil) throw new ErroApi(409, 'PERFIL_VAZIO', 'Preencha o seu perfil no radar antes de usar a extensão.');
        const salvas = await respostasSalvas.listar();
        preenchimento = montar(escolhida, perfil, salvas.map(({ pergunta, texto }) => ({ pergunta, texto })));
      }
      return {
        preenchimento,
        faltaEnviar: faltaEnviar.map(({ id, cargo, empresa, autorizadaEm }) => ({
          id,
          cargo,
          empresa,
          autorizadaEm: autorizadaEm.toISOString(),
        })),
      };
    },
  };
}

// O formulário pode estar no link de candidatura ou na própria página da vaga.
function daPagina({ vaga }: CandidaturaFaltaEnviar, url: string): boolean {
  return [vaga.urlCandidatura, vaga.url].some((link) => link !== null && mesmaPagina(url, link));
}

function montar(c: CandidaturaFaltaEnviar, perfil: Perfil, respostasSalvas: Preenchimento['respostasSalvas']): Preenchimento {
  return {
    candidaturaId: c.id,
    vagaId: c.vagaId,
    cargo: c.cargo,
    empresa: c.empresa,
    idioma: c.respostas.idioma,
    curriculo: c.curriculo,
    contato: {
      nome: perfil.nome,
      email: perfil.email,
      telefone: perfil.telefone,
      cidade: perfil.cidade,
      linkedin: perfil.linkedin,
      github: perfil.github,
      portfolio: perfil.portfolio,
    },
    // As respostas são as da cópia: o que você conferiu ao autorizar.
    respostas: c.respostas.respostas
      .filter((r) => r.texto.trim() !== '')
      .map(({ pergunta, titulo, texto }) => ({ pergunta, titulo, texto })),
    respostasSalvas,
  };
}
