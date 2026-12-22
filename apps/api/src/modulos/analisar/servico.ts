import { randomUUID } from 'node:crypto';
import type { Analise, TextoLido, VagaParaSalvar, VagaSalvaPelaAnalise } from '@radar/contratos';
import { detectarModelo, detectarNiveis } from '../../dominio/classificacao';
import { extrairVagas } from '../../dominio/extrair';
import { normalizarLink } from '../../dominio/link';
import { avaliarVaga } from '../../dominio/nota';
import { limparTexto } from '../../dominio/texto';
import type { AvaliarVagas } from '../avaliacao/servico';
import type { RepositorioPerfil } from '../perfil/repositorio';
import type { LerImagem } from './ocr';
import type { RepositorioAnalise } from './repositorio';

export type ServicoAnalise = {
  /** Lê as vagas do texto e dá a nota, sem salvar nada. */
  analisar(texto: string): Promise<Analise>;
  /** O texto do print, para você conferir antes de analisar. A imagem não é guardada. */
  lerImagem(imagem: Buffer): Promise<TextoLido>;
  salvar(vaga: VagaParaSalvar): Promise<VagaSalvaPelaAnalise>;
};

// Texto curto, como uma mensagem ou um print, quase nunca traz os requisitos: a nota é parcial.
const resumida = (descricao: string) => descricao.length < 800;

export function criarServicoAnalise(
  repositorio: RepositorioAnalise,
  perfis: Pick<RepositorioPerfil, 'ler'>,
  avaliar: AvaliarVagas,
  lerImagem: LerImagem,
): ServicoAnalise {
  return {
    async analisar(texto) {
      const perfil = await perfis.ler();
      const vagas = extrairVagas(texto, { insistir: true });
      return {
        vagas: await Promise.all(
          vagas.map(async (vaga) => {
            const mesma = await repositorio.buscarMesma(vaga.link, vaga.empresa, vaga.titulo);
            return {
              ...vaga,
              avaliacao: perfil
                ? avaliarVaga({ ...vaga, tags: [], resumida: resumida(vaga.descricao), colada: true, idade: null, conferirGolpe: true }, perfil)
                : null,
              jaNoRadar: mesma && { id: mesma.id, titulo: mesma.titulo, situacao: mesma.situacao },
            };
          }),
        ),
      };
    },

    async lerImagem(imagem) {
      return { texto: limparTexto(await lerImagem(imagem)) };
    },

    async salvar(dados) {
      const url = dados.link === null ? null : normalizarLink(dados.link);
      const titulo = limparTexto(dados.titulo);
      const descricao = limparTexto(dados.descricao);
      const local = dados.local ? limparTexto(dados.local) || null : null;
      const doTexto = detectarNiveis(descricao);
      const salva = await repositorio.salvar({
        // Sem link, um id próprio: a vaga repetida já foi procurada pela empresa e título.
        idExterno: url ?? `sem-link:${randomUUID()}`,
        url,
        urlCandidatura: null,
        titulo,
        empresa: dados.empresa ? limparTexto(dados.empresa) || null : null,
        local,
        modelo: detectarModelo(titulo, local ?? '', descricao),
        niveis: detectarNiveis(titulo).length > 0 ? detectarNiveis(titulo) : doTexto.length === 1 ? doTexto : [],
        tags: [],
        descricao,
        resumida: resumida(descricao),
        publicadaEm: null,
      });
      if (!salva.jaExistia) await avaliar();
      return salva;
    },
  };
}
