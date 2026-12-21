import type { EdicaoResposta, IdiomaTexto, Preparacao, Resposta } from '@radar/contratos';
import { lerIdioma } from '../../dominio/leitura';
import { gerarRespostas, tituloDaPergunta, type RespostaGerada } from '../../dominio/respostas';
import { limparTexto } from '../../dominio/texto';
import { ErroApi } from '../../infra/erros';
import type { ServicoCurriculos } from '../curriculos/servico';
import type { RepositorioPerfil } from '../perfil/repositorio';
import type { ServicoVagas } from '../vagas/servico';
import type { RepositorioRespostas, RespostaGuardada } from './repositorio';

export type ServicoRespostas = {
  /** Sem idioma, usa o da vaga. */
  preparar(vagaId: number, idioma?: IdiomaTexto): Promise<Preparacao>;
  salvar(vagaId: number, edicao: EdicaoResposta): Promise<Resposta>;
};

export function criarServicoRespostas(
  repositorio: RepositorioRespostas,
  vagas: Pick<ServicoVagas, 'detalhar'>,
  perfis: Pick<RepositorioPerfil, 'ler'>,
  curriculos: Pick<ServicoCurriculos, 'maisRecente'>,
): ServicoRespostas {
  async function carregar(vagaId: number, escolhido?: IdiomaTexto) {
    const vaga = await vagas.detalhar(vagaId);
    const perfil = await perfis.ler();
    if (!perfil) throw new ErroApi(409, 'SEM_PERFIL', 'Preencha o seu perfil para o radar preparar as respostas.');
    const idiomaDaVaga = lerIdioma(vaga);
    const idioma = escolhido ?? idiomaDaVaga;
    const geradas = gerarRespostas(vaga, perfil, idioma);
    return { idioma, idiomaDaVaga, geradas, guardadas: await repositorio.listar(vagaId, idioma) };
  }

  return {
    async preparar(vagaId, escolhido) {
      const { idioma, idiomaDaVaga, geradas, guardadas } = await carregar(vagaId, escolhido);
      return {
        idioma,
        idiomaDaVaga,
        curriculo: await curriculos.maisRecente(idioma),
        respostas: juntar(geradas, guardadas),
      };
    },

    async salvar(vagaId, { idioma, pergunta, texto: enviado }) {
      const { geradas, guardadas } = await carregar(vagaId, idioma);
      const gerada = geradas.find((g) => g.pergunta === pergunta);
      if (!gerada && !guardadas.some((g) => g.pergunta === pergunta)) {
        throw new ErroApi(404, 'PERGUNTA_NAO_ENCONTRADA', 'Essa pergunta não existe mais nesta vaga. Recarregue a página.');
      }
      const texto = enviado === null ? null : limparTexto(enviado);
      // Igual ao gerado não é edição: assim ela continua acompanhando o perfil.
      if (texto === null || texto === gerada?.texto) {
        await repositorio.apagar(vagaId, idioma, pergunta);
        return { ...(gerada ?? vazia(pergunta)), editada: false };
      }
      await repositorio.gravar(vagaId, idioma, { pergunta, texto });
      return editar(gerada ?? vazia(pergunta), texto);
    },
  };
}

const vazia = (pergunta: string): RespostaGerada => ({
  pergunta,
  titulo: tituloDaPergunta(pergunta),
  texto: '',
  falta: 'A vaga ou o perfil não citam mais este item.',
});

const editar = (resposta: RespostaGerada, texto: string): Resposta => ({
  ...resposta,
  texto,
  falta: texto === '' ? 'Você deixou esta resposta em branco.' : null,
  editada: true,
});

function juntar(geradas: RespostaGerada[], guardadas: RespostaGuardada[]): Resposta[] {
  const textos = new Map(guardadas.map((g) => [g.pergunta, g.texto]));
  const conhecidas = new Set(geradas.map((g) => g.pergunta));
  // O anúncio pode deixar de citar uma tecnologia, mas o que ela escreveu não some.
  const orfas = guardadas.filter((g) => !conhecidas.has(g.pergunta)).map((g) => vazia(g.pergunta));
  return [...geradas, ...orfas].map((resposta) => {
    const texto = textos.get(resposta.pergunta);
    return texto === undefined ? { ...resposta, editada: false } : editar(resposta, texto);
  });
}
