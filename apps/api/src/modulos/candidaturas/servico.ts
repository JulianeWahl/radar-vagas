import {
  DIAS_PARA_COBRAR,
  esquemaCopiaRespostas,
  esquemaCopiaVaga,
  esquemaStatus,
  STATUS_QUE_ESPERAM_RETORNO,
  chaveDaEmpresa,
  DIAS_MESMA_EMPRESA,
  MINUTOS_PARA_DESFAZER,
  STATUS_QUE_A_VAGA_ENCERRADA_FECHA,
  type Autorizacao,
  type CandidaturaDireta,
  type CandidaturasRecentes,
  type Candidatura as CandidaturaContrato,
  type Cobranca,
  type CopiaVaga,
  type FiltroCandidaturas,
  type ListaCandidaturas,
  type MudancaStatus,
  type ResultadoLocalizador,
  type ResumoCandidatura,
  type Status,
  type Vaga,
  esquemaEnvioPelaExtensao,
  type EnvioPelaExtensao,
} from '@radar/contratos';
import { diasDesde } from '../../dominio/idade';
import { localizar } from '../../dominio/localizador';
import type { Candidatura } from '../../gerado/prisma/client';
import { ErroApi } from '../../infra/erros';
import type { ServicoCurriculos } from '../curriculos/servico';
import type { ServicoRespostas } from '../respostas/servico';
import type { ServicoVagas } from '../vagas/servico';
import type { CandidaturaLida, NovoEvento, RepositorioCandidaturas } from './repositorio';

export type ServicoCandidaturas = {
  autorizar(vagaId: number, autorizacao: Autorizacao): Promise<CandidaturaContrato>;
  listar(filtro: FiltroCandidaturas): Promise<ListaCandidaturas>;
  detalhar(id: number): Promise<CandidaturaContrato>;
  mudarStatus(id: number, mudanca: MudancaStatus): Promise<CandidaturaContrato>;
  /** Enviei do painel da extensão: marca como enviada e guarda a cópia do formulário. */
  registrarEnvioPelaExtensao(id: number, envio: EnvioPelaExtensao): Promise<CandidaturaContrato>;
  cobrar(id: number, cobranca: Cobranca): Promise<CandidaturaContrato>;
  anotar(id: number, anotacoes: string): Promise<CandidaturaContrato>;
  /** "Quem me respondeu?": até 3 candidaturas parecidas com o texto colado. */
  localizar(texto: string): Promise<ResultadoLocalizador>;
  /** "Já me candidatei": cria a candidatura já como enviada, com a data de hoje. */
  registrarDireta(vagaId: number, dados: CandidaturaDireta): Promise<CandidaturaContrato>;
  desfazerDireta(id: number): Promise<void>;
  /** Candidaturas na mesma empresa da vaga nos últimos 30 dias, para avisar antes de confirmar. */
  recentesNaEmpresa(vagaId: number): Promise<CandidaturasRecentes>;
  /** "Vaga encerrada": tira a vaga da fila ou marca a candidatura sem resposta como encerrada. */
  encerrarVaga(vagaId: number): Promise<Vaga>;
  /** "Desfazer" do encerramento. */
  desfazerEncerramento(vagaId: number): Promise<Vaga>;
};

const NOME_DO_STATUS: Record<Status, string> = {
  autorizada: 'autorizada',
  enviada: 'enviada',
  respondeu: 'respondeu',
  teste: 'teste',
  entrevista: 'entrevista',
  oferta: 'oferta',
  recusada: 'recusada',
  encerrada: 'encerrada',
};

export function criarServicoCandidaturas(
  repositorio: RepositorioCandidaturas,
  vagas: Pick<ServicoVagas, 'detalhar'>,
  respostas: Pick<ServicoRespostas, 'preparar'>,
  curriculos: Pick<ServicoCurriculos, 'buscar'>,
  agora: () => Date = () => new Date(),
): ServicoCandidaturas {
  async function exigir(id: number): Promise<CandidaturaLida> {
    const candidatura = await repositorio.buscar(id);
    if (!candidatura) throw new ErroApi(404, 'CANDIDATURA_NAO_ENCONTRADA', 'Essa candidatura não existe.');
    return candidatura;
  }

  async function detalhar(id: number): Promise<CandidaturaContrato> {
    return paraContrato(await exigir(id), agora());
  }

  async function registrar(atual: CandidaturaLida, evento: NovoEvento): Promise<CandidaturaContrato> {
    if (!(await repositorio.registrarEvento(atual, evento))) {
      throw new ErroApi(409, 'CANDIDATURA_MUDOU', 'A candidatura mudou enquanto você registrava. Recarregue a página.');
    }
    return detalhar(atual.id);
  }

  return {
    async autorizar(vagaId, { idioma, curriculoId }) {
      const vaga = await vagas.detalhar(vagaId);
      if (vaga.situacao === 'autorizada') {
        throw new ErroApi(409, 'JA_AUTORIZADA', 'Você já autorizou esta vaga. Veja em Candidaturas.');
      }
      if (vaga.situacao === 'pulada') throw new ErroApi(409, 'VAGA_PULADA', 'Devolva a vaga à fila antes de autorizar.');
      if (!(await curriculos.buscar(curriculoId))) {
        throw new ErroApi(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', {
          curriculoId: ['Esse currículo não existe mais. Escolha outro.'],
        });
      }
      const preparacao = await respostas.preparar(vagaId, idioma);
      const id = await repositorio.autorizar({
        vagaId,
        curriculoId,
        empresa: vaga.empresa,
        cargo: vaga.titulo,
        copiaVaga: copiar(vaga),
        copiaRespostas: { idioma: preparacao.idioma, respostas: preparacao.respostas },
        agora: agora(),
      });
      if (id === null) throw new ErroApi(409, 'JA_AUTORIZADA', 'Esta vaga saiu da fila enquanto você autorizava. Recarregue a página.');
      return detalhar(id);
    },

    async registrarDireta(vagaId, { curriculoId }) {
      const vaga = await vagas.detalhar(vagaId);
      if (vaga.situacao === 'autorizada') {
        throw new ErroApi(409, 'JA_AUTORIZADA', 'Esta vaga já tem candidatura. Veja em Candidaturas.');
      }
      if (vaga.situacao === 'pulada') throw new ErroApi(409, 'VAGA_PULADA', 'Devolva a vaga à fila antes de registrar a candidatura.');
      const curriculo = await curriculos.buscar(curriculoId);
      if (!curriculo) {
        throw new ErroApi(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', {
          curriculoId: ['Esse currículo não existe mais. Escolha outro.'],
        });
      }
      const id = await repositorio.registrarDireta({
        vagaId,
        curriculoId,
        empresa: vaga.empresa,
        cargo: vaga.titulo,
        copiaVaga: copiar(vaga),
        // O radar não preparou respostas: o que foi escrito ficou no site da vaga.
        copiaRespostas: { idioma: curriculo.idioma, respostas: [] },
        observacao: 'Candidatura feita direto no site, sem autorizar antes.',
        agora: agora(),
      });
      if (id === null) throw new ErroApi(409, 'JA_AUTORIZADA', 'Esta vaga saiu da fila enquanto você registrava. Recarregue a página.');
      return detalhar(id);
    },

    async desfazerDireta(id) {
      const atual = await exigir(id);
      const [evento] = atual.eventos;
      const direta = atual.eventos.length === 1 && evento?.paraStatus === 'enviada';
      const noPrazo = agora().getTime() - atual.autorizadaEm.getTime() <= MINUTOS_PARA_DESFAZER * 60 * 1000;
      if (!direta || !noPrazo || !(await repositorio.desfazerDireta(id, atual.vagaId))) {
        throw new ErroApi(409, 'NAO_DA_PARA_DESFAZER', 'Não dá mais para desfazer. Se precisar, mude o status na página da candidatura.');
      }
    },

    async recentesNaEmpresa(vagaId) {
      const { empresa } = await vagas.detalhar(vagaId);
      if (!empresa) return { recentes: [] };
      const chave = chaveDaEmpresa(empresa);
      const desde = new Date(agora().getTime() - DIAS_MESMA_EMPRESA * 24 * 60 * 60 * 1000);
      const recentes = (await repositorio.desde(desde)).filter((c) => c.empresa !== null && chaveDaEmpresa(c.empresa) === chave);
      return {
        recentes: recentes.map(({ id, cargo, empresa: nome, status, autorizadaEm, enviadaEm }) => ({
          id,
          cargo,
          empresa: nome,
          status,
          autorizadaEm: autorizadaEm.toISOString(),
          enviadaEm: enviadaEm?.toISOString() ?? null,
        })),
      };
    },

    async encerrarVaga(vagaId) {
      const vaga = await vagas.detalhar(vagaId);
      if (vaga.situacao === 'encerrada' || vaga.candidaturaStatus === 'encerrada') {
        throw new ErroApi(409, 'JA_ENCERRADA', 'Essa vaga já está marcada como encerrada.');
      }
      if (vaga.candidaturaId !== null) {
        const atual = await exigir(vaga.candidaturaId);
        // Entrevista ou oferta: o processo pode seguir mesmo com o anúncio fechado.
        if (!STATUS_QUE_A_VAGA_ENCERRADA_FECHA.includes(atual.status)) {
          throw new ErroApi(
            409,
            'CANDIDATURA_EM_ANDAMENTO',
            `A candidatura está como "${NOME_DO_STATUS[atual.status]}" e não muda sozinha. Se o processo acabou, mude o status na página da candidatura.`,
          );
        }
        await registrar(atual, {
          tipo: 'mudanca_status',
          deStatus: atual.status,
          paraStatus: 'encerrada',
          observacao: 'A vaga foi encerrada.',
          ocorridoEm: agora(),
        });
      } else if (vaga.situacao === 'pulada') {
        throw new ErroApi(409, 'VAGA_PULADA', 'Devolva a vaga à fila antes de marcar como encerrada.');
      } else if (!(await repositorio.encerrarVaga(vagaId))) {
        throw new ErroApi(409, 'VAGA_MUDOU', 'A vaga mudou enquanto você marcava. Recarregue a página.');
      }
      return vagas.detalhar(vagaId);
    },

    async desfazerEncerramento(vagaId) {
      const vaga = await vagas.detalhar(vagaId);
      const naoDa = () => new ErroApi(409, 'VAGA_NAO_ENCERRADA', 'Essa vaga não está marcada como encerrada.');
      if (vaga.candidaturaId !== null) {
        const atual = await exigir(vaga.candidaturaId);
        const ultimo = atual.eventos.at(-1);
        // Volta ao status de antes do encerramento, que fica registrado no próprio evento.
        if (atual.status !== 'encerrada' || ultimo?.paraStatus !== 'encerrada' || !ultimo.deStatus) throw naoDa();
        await registrar(atual, {
          tipo: 'mudanca_status',
          deStatus: 'encerrada',
          paraStatus: ultimo.deStatus,
          observacao: 'Encerramento desfeito.',
          ocorridoEm: agora(),
        });
      } else if (!(await repositorio.reabrirVaga(vagaId))) {
        throw naoDa();
      }
      return vagas.detalhar(vagaId);
    },

    async listar(filtro) {
      const hoje = agora();
      const { itens, totais, paraCobrar } = await repositorio.listar(filtro, hoje);
      return {
        itens: itens.map((c) => resumir(c, hoje)),
        totais: Object.fromEntries(esquemaStatus.options.map((s) => [s, totais[s] ?? 0])) as Record<Status, number>,
        paraCobrar,
      };
    },

    detalhar,

    async mudarStatus(id, { status, observacao, data }) {
      const atual = await exigir(id);
      if (atual.status === status) {
        throw new ErroApi(409, 'MESMO_STATUS', `A candidatura já está como "${NOME_DO_STATUS[status]}".`);
      }
      return registrar(atual, {
        tipo: 'mudanca_status',
        deStatus: atual.status,
        paraStatus: status,
        observacao: semTexto(observacao),
        ocorridoEm: quando(data, agora(), atual.ultimoEventoEm),
      });
    },

    async registrarEnvioPelaExtensao(id, { campos }) {
      const atual = await exigir(id);
      if (atual.status !== 'autorizada') {
        throw new ErroApi(409, 'NAO_ESTA_EM_FALTA_ENVIAR', `A candidatura já está como "${NOME_DO_STATUS[atual.status]}".`);
      }
      return registrar(atual, {
        tipo: 'mudanca_status',
        deStatus: 'autorizada',
        paraStatus: 'enviada',
        observacao: 'Enviada pelo painel da extensão.',
        ocorridoEm: quando(undefined, agora(), atual.ultimoEventoEm),
        copiaPreenchimento: campos,
      });
    },

    async cobrar(id, { observacao, data }) {
      const atual = await exigir(id);
      if (!STATUS_QUE_ESPERAM_RETORNO.includes(atual.status)) {
        throw new ErroApi(409, 'SEM_COBRANCA', 'Só dá para cobrar depois de enviar, e antes de uma oferta ou recusa.');
      }
      return registrar(atual, {
        tipo: 'cobranca',
        deStatus: atual.status,
        paraStatus: null,
        observacao: semTexto(observacao),
        ocorridoEm: quando(data, agora(), atual.ultimoEventoEm),
      });
    },

    async localizar(texto) {
      const hoje = agora();
      const { itens } = await repositorio.listar({ cobrar: false }, hoje);
      const resultado = localizar(
        texto,
        itens.map((c) => {
          const { url, urlCandidatura } = LINKS.parse(c.copiaVaga);
          return { ...c, links: [url, urlCandidatura].filter((link) => link !== null) };
        }),
      );
      const porId = new Map(itens.map((c) => [c.id, c]));
      return {
        certeza: resultado.certeza,
        alertas: resultado.alertas,
        candidatas: resultado.candidatas.flatMap(({ id, pontos, motivos }) => {
          const candidatura = porId.get(id);
          return candidatura ? [{ candidatura: resumir(candidatura, hoje), pontos, motivos }] : [];
        }),
      };
    },

    async anotar(id, anotacoes) {
      if (!(await repositorio.anotar(id, anotacoes.trim()))) {
        throw new ErroApi(404, 'CANDIDATURA_NAO_ENCONTRADA', 'Essa candidatura não existe.');
      }
      return detalhar(id);
    },
  };
}

/**
 * Sem data, ou com a de hoje, vale o momento do registro. Um dia anterior vale ao meio-dia, no fuso da máquina.
 * Nunca antes do último registro: a linha do tempo segue a ordem em que o status mudou.
 */
export function quando(data: string | undefined, agora: Date, ultimo: Date): Date {
  if (!data) return agora;
  const [ano = 0, mes = 1, dia = 1] = data.split('-').map(Number);
  const escolhido = new Date(ano, mes - 1, dia, 12);
  const erro = (mensagem: string) => new ErroApi(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', { data: [mensagem] });
  if (escolhido.toDateString() === agora.toDateString()) return agora;
  if (escolhido > agora) throw erro('A data não pode estar no futuro.');
  if (escolhido.toDateString() === ultimo.toDateString()) return escolhido > ultimo ? escolhido : ultimo;
  if (escolhido < ultimo) throw erro(`A data não pode ser anterior ao último registro, de ${ultimo.toLocaleDateString('pt-BR')}.`);
  return escolhido;
}

const LINKS = esquemaCopiaVaga.pick({ url: true, urlCandidatura: true });

const semTexto = (texto: string | undefined): string | null => (texto === undefined || texto === '' ? null : texto);

function copiar(vaga: Vaga): CopiaVaga {
  const { fonte, url, urlCandidatura, titulo, empresa, local, modelo, pais, salario, descricao, publicadaEm, nota, motivos } = vaga;
  return { fonte, url, urlCandidatura, titulo, empresa, local, modelo, pais, salario, descricao, publicadaEm, nota, motivos };
}

function resumir(c: Candidatura, hoje: Date): ResumoCandidatura {
  const dias = diasDesde(c.ultimoEventoEm, hoje);
  return {
    id: c.id,
    vagaId: c.vagaId,
    empresa: c.empresa,
    cargo: c.cargo,
    status: c.status,
    autorizadaEm: c.autorizadaEm.toISOString(),
    enviadaEm: c.enviadaEm?.toISOString() ?? null,
    ultimoEventoEm: c.ultimoEventoEm.toISOString(),
    diasSemNovidade: dias,
    cobrar: STATUS_QUE_ESPERAM_RETORNO.includes(c.status) && dias >= DIAS_PARA_COBRAR,
  };
}

function paraContrato(c: CandidaturaLida, hoje: Date): CandidaturaContrato {
  return {
    ...resumir(c, hoje),
    anotacoes: c.anotacoes,
    curriculo: c.curriculo,
    // O formato foi conferido ao gravar. Ler de novo avisa se um dado antigo ficou diferente.
    vaga: esquemaCopiaVaga.parse(c.copiaVaga),
    respostas: esquemaCopiaRespostas.parse(c.copiaRespostas),
    preenchimento: c.copiaPreenchimento === null ? null : esquemaEnvioPelaExtensao.shape.campos.parse(c.copiaPreenchimento),
    eventos: c.eventos.map((e) => ({
      id: e.id,
      tipo: e.tipo,
      deStatus: e.deStatus,
      paraStatus: e.paraStatus,
      observacao: e.observacao,
      ocorridoEm: e.ocorridoEm.toISOString(),
    })),
  };
}
