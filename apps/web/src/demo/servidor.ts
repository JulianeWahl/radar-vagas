// O "servidor" da demonstração pública: responde as mesmas rotas da API, na memória da página.
// Os dados são a foto fictícia da Juliane Demo (npm run demo:fotografar). Recarregar a página volta ao começo.
// As regras de nota, leitura de vagas, Top 10 e "Quem me respondeu?" são as mesmas da API, importadas do domínio.
import {
  chaveDaEmpresa,
  vagasAbertasDaEmpresa,
  type VagaAberta,
  DIAS_MESMA_EMPRESA,
  DIAS_PARA_COBRAR,
  esquemaAcompanhar,
  esquemaAnotacoes,
  esquemaAutorizacao,
  esquemaCandidatura,
  esquemaCandidaturaDireta,
  esquemaCobranca,
  esquemaColetas,
  esquemaCurriculos,
  esquemaEdicaoRespostaSalva,
  esquemaEdicaoResposta,
  esquemaEdicaoVaga,
  esquemaFiltroCandidaturas,
  esquemaFiltroVagas,
  esquemaLinkDaVaga,
  esquemaListaEmpresas,
  esquemaMudancaStatus,
  esquemaNovaVaga,
  esquemaPerfil,
  esquemaPreparacao,
  esquemaPulo,
  esquemaRespostasSalvas,
  esquemaTextoParaAnalisar,
  esquemaVaga,
  esquemaVagaParaSalvar,
  esquemaVagaResumo,
  esquemaStatus,
  FONTE_ANALISADA,
  MINUTOS_PARA_DESFAZER,
  STATUS_QUE_A_VAGA_ENCERRADA_FECHA,
  PAIS_NAO_INFORMADO,
  STATUS_QUE_ESPERAM_RETORNO,
  type Candidatura,
  type CopiaVaga,
  type Evento,
  type Lista,
  type Perfil,
  type Preparacao,
  type ResumoCandidatura,
  type Status,
  type Vaga,
  type VagaResumo,
} from '@radar/contratos';
import { z } from 'zod';
import { detectarModelo, detectarNiveis } from '../../../api/src/dominio/classificacao';
import { extrairVagas } from '../../../api/src/dominio/extrair';
import { lerPais, lerSalario } from '../../../api/src/dominio/leitura';
import { normalizarLink } from '../../../api/src/dominio/link';
import { localizar } from '../../../api/src/dominio/localizador';
import { avaliarVaga } from '../../../api/src/dominio/nota';
import { chaveDoCargo } from '../../../api/src/dominio/repetidas';
import { limparTexto } from '../../../api/src/dominio/texto';
import { diaLocal, escolherTop, NOTA_MINIMA_DO_TOP, ordenarParaTop, TAMANHO_DO_TOP } from '../../../api/src/dominio/top';
import fotografiaBruta from './fotografia.json';

/** O mesmo formato de erro da API: a tela mostra a mensagem como mostraria a de verdade. */
export class ErroDemo extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly campos: Record<string, string[]> = {},
  ) {
    super(mensagem);
  }
}

const esquemaFotografia = z.object({
  tiradaEm: z.iso.datetime(),
  perfil: esquemaPerfil,
  curriculos: esquemaCurriculos,
  vagas: z.array(esquemaVaga),
  respostas: z.record(z.string(), z.object({ pt: esquemaPreparacao, en: esquemaPreparacao })),
  candidaturas: z.array(esquemaCandidatura),
  empresas: esquemaListaEmpresas,
  respostasSalvas: esquemaRespostasSalvas,
  coletas: esquemaColetas,
});
type Fotografia = z.infer<typeof esquemaFotografia>;

const DIA = 86_400_000;
const DATA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/** Leva todas as datas da foto para perto de hoje: "há 2 dias" continua "há 2 dias" em qualquer visita. */
function trazerParaHoje<T>(valor: T, deslocamento: number): T {
  if (typeof valor === 'string' && DATA_ISO.test(valor)) return new Date(Date.parse(valor) + deslocamento).toISOString() as T;
  if (Array.isArray(valor)) return valor.map((item: unknown) => trazerParaHoje(item, deslocamento)) as T;
  if (valor !== null && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([chave, item]) => [chave, trazerParaHoje(item, deslocamento)])) as T;
  }
  return valor;
}

type Estado = Fotografia & {
  proximoId: {
    vaga: number;
    candidatura: number;
    evento: number;
    resposta: number;
  };
};

export function criarEstado(agora = new Date()): Estado {
  const foto = esquemaFotografia.parse(fotografiaBruta);
  // Em dias inteiros, para "hoje" e "ontem" não mudarem de lado à meia-noite.
  const deslocamento = Math.round((agora.getTime() - Date.parse(foto.tiradaEm)) / DIA) * DIA;
  const trazida = trazerParaHoje(foto, deslocamento);
  // Como a API ao abrir: a nota segue as regras de agora, mesmo que a foto seja de antes de uma mudança nelas.
  const estado = { ...trazida, vagas: reavaliar(trazida.vagas, trazida.perfil) };
  const maior = (ids: number[]) => Math.max(0, ...ids) + 1;
  return {
    ...estado,
    proximoId: {
      vaga: maior(estado.vagas.map((v) => v.id)),
      candidatura: maior(estado.candidaturas.map((c) => c.id)),
      evento: maior(estado.candidaturas.flatMap((c) => c.eventos.map((e) => e.id))),
      resposta: maior(estado.respostasSalvas.respostas.map((r) => r.id)),
    },
  };
}

let estado = criarEstado();

/** Para os testes: volta ao estado da foto, como recarregar a página. */
export function recomecar(agora?: Date): void {
  estado = criarEstado(agora);
}

const POR_PAGINA = 20;
const LISTAS: Record<Lista, (v: Vaga) => boolean> = {
  fila: (v) => v.situacao === 'nova' && v.descarte === null,
  puladas: (v) => v.situacao === 'pulada',
  descartadas: (v) => v.situacao === 'nova' && v.descarte !== null,
  encerradas: (v) => v.situacao === 'encerrada',
};

const naoEncontrada = (oque: string) => new ErroDemo(404, 'NAO_ENCONTRADA', `${oque} não existe.`);

/** O mesmo formato de erro de validação da API. */
function validar<T>(esquema: z.ZodType<T>, dados: unknown): T {
  const lido = esquema.safeParse(dados);
  if (lido.success) return lido.data;
  const campos: Record<string, string[]> = {};
  for (const { path, message } of lido.error.issues) (campos[String(path[0] ?? 'corpo')] ??= []).push(message);
  throw new ErroDemo(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', campos);
}

function vagaPorId(id: number): Vaga {
  const vaga = estado.vagas.find((v) => v.id === id);
  if (!vaga) throw naoEncontrada('Essa vaga');
  return vaga;
}

function candidaturaPorId(id: number): Candidatura {
  const candidatura = estado.candidaturas.find((c) => c.id === id);
  if (!candidatura) throw naoEncontrada('Essa candidatura');
  return candidatura;
}

function resumo(vaga: Vaga, maisNoGrupo = 0): VagaResumo {
  // O resumo é a vaga sem a descrição, como na lista da API.
  return { ...esquemaVagaResumo.omit({ maisNoGrupo: true }).parse(vaga), maisNoGrupo };
}

// Declarações, e não constantes: criarEstado usa as duas antes desta linha, ao carregar o arquivo.
function dataDaVaga(v: Vaga): number {
  return Date.parse(v.publicadaEm ?? v.criadaEm);
}
function colada(v: Vaga): boolean {
  return v.fonte === 'manual' || v.fonte === FONTE_ANALISADA;
}

/** A mesma ordem da fila da API: abertas antes, maior nota, mais nova. */
function ordenar(a: Vaga, b: Vaga): number {
  const encerrada = Number(a.encerradaEm !== null) - Number(b.encerradaEm !== null);
  if (encerrada !== 0) return encerrada;
  if (a.nota !== b.nota) return (b.nota ?? -1) - (a.nota ?? -1);
  return dataDaVaga(b) - dataDaVaga(a) || b.id - a.id;
}

function listarVagas(parametros: URLSearchParams) {
  const filtro = validar(esquemaFiltroVagas, Object.fromEntries(parametros));
  const recente = (v: Vaga) => filtro.dias === null || colada(v) || dataDaVaga(v) >= Date.now() - filtro.dias * DIA;
  const passa = (v: Vaga) =>
    LISTAS[filtro.lista](v) &&
    (filtro.notaMin === undefined || (v.nota ?? -1) >= filtro.notaMin) &&
    (!filtro.modelo || v.modelo === filtro.modelo) &&
    (!filtro.pais || (filtro.pais === PAIS_NAO_INFORMADO ? v.pais === null : v.pais === filtro.pais)) &&
    (!filtro.fonte || v.fonte === filtro.fonte) &&
    (!filtro.plenoPossivel || v.plenoPossivel) &&
    (!filtro.nivel || v.niveis.includes(filtro.nivel)) &&
    (!filtro.grupo || v.grupo === filtro.grupo);
  const semIdade = estado.vagas.filter(passa);
  const todas = semIdade.filter(recente).sort(ordenar);
  const agrupar = filtro.lista === 'fila' && !filtro.grupo;
  const tamanho = new Map<string, number>();
  for (const v of todas) tamanho.set(v.grupo, (tamanho.get(v.grupo) ?? 0) + 1);
  const linhas = agrupar ? todas.filter((v, i) => todas.findIndex((o) => o.grupo === v.grupo) === i) : todas;
  const pagina = filtro.grupo ? linhas : linhas.slice((filtro.pagina - 1) * POR_PAGINA, filtro.pagina * POR_PAGINA);
  const contar = (lista: Lista) => estado.vagas.filter((v) => LISTAS[lista](v) && recente(v)).length;
  return {
    itens: pagina.map((v) => resumo(v, agrupar ? (tamanho.get(v.grupo) ?? 1) - 1 : 0)),
    total: todas.length,
    antigas: semIdade.length - todas.length,
    pagina: filtro.pagina,
    paginas: filtro.grupo ? 1 : Math.max(1, Math.ceil(linhas.length / POR_PAGINA)),
    totais: {
      fila: contar('fila'),
      puladas: contar('puladas'),
      descartadas: contar('descartadas'),
      encerradas: contar('encerradas'),
    },
    opcoes: {
      fontes: [...new Set(estado.vagas.map((v) => v.fonte))].sort(),
      paises: [...new Set(estado.vagas.map((v) => v.pais ?? PAIS_NAO_INFORMADO))].sort(),
    },
  };
}

function top() {
  const candidatas = ordenarParaTop(
    estado.vagas
      .filter((v) => LISTAS.fila(v) && v.encerradaEm === null && (v.nota ?? 0) >= NOTA_MINIMA_DO_TOP)
      .map((v) => ({ ...v, data: dataDaVaga(v) })),
    { priorizarBrasil: estado.perfil.priorizarBrasil },
  );
  return {
    dia: diaLocal(new Date()),
    notaMinima: NOTA_MINIMA_DO_TOP,
    // Na foto, todas as vagas vêm da mesma fonte, "Demonstração": o limite de 4 por fonte deixaria o Top com 5.
    vagas: escolherTop(candidatas, [], TAMANHO_DO_TOP, TAMANHO_DO_TOP).map((v) => resumo(v)),
  };
}

/** Recalcula a nota de todas as vagas com o perfil, como a API faz ao salvar o perfil. */
function avaliarTodas(perfil: Perfil): number {
  const antes = estado.vagas;
  estado.vagas = reavaliar(antes, perfil);
  return estado.vagas.filter((vaga, i) => {
    const anterior = antes[i];
    return (
      JSON.stringify([vaga.nota, vaga.motivos, vaga.avisos, vaga.descarte]) !==
      JSON.stringify([anterior?.nota, anterior?.motivos, anterior?.avisos, anterior?.descarte])
    );
  }).length;
}

function reavaliar(vagas: Vaga[], perfil: Perfil): Vaga[] {
  return vagas.map((vaga) => ({
    ...vaga,
    ...avaliarVaga(
      {
        ...vaga,
        colada: colada(vaga),
        conferirGolpe: vaga.fonte === FONTE_ANALISADA,
        idade: colada(vaga)
          ? null
          : {
              dias: Math.floor((Date.now() - dataDaVaga(vaga)) / DIA),
              publicada: vaga.publicadaEm !== null,
            },
      },
      perfil,
    ),
  }));
}

type NovaNaMemoria = Pick<Vaga, 'fonte' | 'url' | 'titulo' | 'empresa' | 'local' | 'descricao' | 'resumida'>;

function criarVaga(dados: NovaNaMemoria): Vaga {
  const agora = new Date().toISOString();
  const doTexto = detectarNiveis(dados.descricao);
  const vaga: Vaga = {
    ...dados,
    id: estado.proximoId.vaga++,
    urlCandidatura: null,
    modelo: detectarModelo(dados.titulo, dados.local ?? '', dados.descricao),
    niveis: detectarNiveis(dados.titulo).length > 0 ? detectarNiveis(dados.titulo) : doTexto.length === 1 ? doTexto : [],
    tags: [],
    publicadaEm: null,
    criadaEm: agora,
    encerradaEm: null,
    situacao: 'nova',
    candidaturaId: null,
    candidaturaStatus: null,
    motivoPulo: null,
    salario: lerSalario(dados.descricao),
    pais: lerPais(dados),
    grupo: chaveDaEmpresa(dados.empresa ?? `vaga-${estado.proximoId.vaga}`),
    repetidaDe: null,
    origens: [],
    nota: null,
    motivos: [],
    avisos: [],
    descarte: null,
    afirmativaParaVoce: null,
    plenoPossivel: false,
  };
  const avaliada = {
    ...vaga,
    ...avaliarVaga(
      {
        ...vaga,
        colada: true,
        idade: null,
        conferirGolpe: vaga.fonte === FONTE_ANALISADA,
      },
      estado.perfil,
    ),
  };
  estado.vagas.push(avaliada);
  return avaliada;
}

function mesmaVaga(link: string | null, empresa: string | null, titulo: string): Vaga | undefined {
  if (link) {
    const porLink = estado.vagas.find((v) => v.url === link || v.urlCandidatura === link);
    if (porLink) return porLink;
  }
  const chave = chaveDoCargo(empresa, titulo);
  return chave === null ? undefined : estado.vagas.find((v) => chaveDoCargo(v.empresa, v.titulo) === chave);
}

function resumir(c: Candidatura): ResumoCandidatura {
  const dias = Math.floor((Date.now() - Date.parse(c.ultimoEventoEm)) / DIA);
  return {
    id: c.id,
    vagaId: c.vagaId,
    empresa: c.empresa,
    cargo: c.cargo,
    status: c.status,
    autorizadaEm: c.autorizadaEm,
    enviadaEm: c.enviadaEm,
    ultimoEventoEm: c.ultimoEventoEm,
    diasSemNovidade: dias,
    cobrar: STATUS_QUE_ESPERAM_RETORNO.includes(c.status) && dias >= DIAS_PARA_COBRAR,
  };
}

const detalhar = (c: Candidatura): Candidatura => ({ ...c, ...resumir(c) });

function copiar(vaga: Vaga): CopiaVaga {
  const { fonte, url, urlCandidatura, titulo, empresa, local, modelo, pais, salario, descricao, publicadaEm, nota, motivos } = vaga;
  return {
    fonte,
    url,
    urlCandidatura,
    titulo,
    empresa,
    local,
    modelo,
    pais,
    salario,
    descricao,
    publicadaEm,
    nota,
    motivos,
  };
}

function exigirNaFila(vaga: Vaga, acao: string): void {
  if (vaga.situacao === 'autorizada') throw new ErroDemo(409, 'JA_AUTORIZADA', 'Esta vaga já tem candidatura. Veja em Candidaturas.');
  if (vaga.situacao === 'pulada') throw new ErroDemo(409, 'VAGA_PULADA', `Devolva a vaga à fila antes de ${acao}.`);
}

function curriculoPorId(id: number) {
  const curriculo = estado.curriculos.curriculos.find((c) => c.id === id);
  if (!curriculo)
    throw new ErroDemo(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', {
      curriculoId: ['Esse currículo não existe mais. Escolha outro.'],
    });
  return curriculo;
}

function novaCandidatura(
  vaga: Vaga,
  curriculoId: number,
  respostas: Candidatura['respostas'],
  status: Status,
  observacao: string | null,
): Candidatura {
  const curriculo = curriculoPorId(curriculoId);
  const agora = new Date().toISOString();
  const eventos: Evento[] =
    status === 'enviada'
      ? [
          {
            id: estado.proximoId.evento++,
            tipo: 'mudanca_status',
            deStatus: null,
            paraStatus: 'enviada',
            observacao,
            ocorridoEm: agora,
          },
        ]
      : [];
  const candidatura: Candidatura = {
    id: estado.proximoId.candidatura++,
    vagaId: vaga.id,
    empresa: vaga.empresa,
    cargo: vaga.titulo,
    status,
    autorizadaEm: agora,
    enviadaEm: status === 'enviada' ? agora : null,
    ultimoEventoEm: agora,
    diasSemNovidade: 0,
    cobrar: false,
    anotacoes: '',
    curriculo: {
      id: curriculo.id,
      nome: curriculo.nome,
      idioma: curriculo.idioma,
      formato: curriculo.formato,
    },
    vaga: copiar(vaga),
    respostas,
    preenchimento: null,
    eventos,
  };
  estado.candidaturas.unshift(candidatura);
  vaga.situacao = 'autorizada';
  vaga.candidaturaId = candidatura.id;
  vaga.candidaturaStatus = status;
  return detalhar(candidatura);
}

function registrarEvento(c: Candidatura, evento: Omit<Evento, 'id' | 'ocorridoEm'>, data: string | undefined): Candidatura {
  const ocorridoEm = quando(data, c.ultimoEventoEm);
  c.eventos.push({ ...evento, id: estado.proximoId.evento++, ocorridoEm });
  c.ultimoEventoEm = ocorridoEm;
  if (evento.paraStatus) {
    c.status = evento.paraStatus;
    vagaPorId(c.vagaId).candidaturaStatus = evento.paraStatus;
    if (evento.paraStatus === 'enviada' && c.enviadaEm === null) c.enviadaEm = ocorridoEm;
  }
  return detalhar(c);
}

/** A mesma regra da API: a data escolhida não pode estar no futuro nem antes do último registro. */
function quando(data: string | undefined, ultimo: string): string {
  const agora = new Date();
  if (!data) return agora.toISOString();
  const [ano = 0, mes = 1, dia = 1] = data.split('-').map(Number);
  const escolhido = new Date(ano, mes - 1, dia, 12);
  const erro = (mensagem: string) =>
    new ErroDemo(400, 'DADOS_INVALIDOS', 'Confira os campos indicados.', {
      data: [mensagem],
    });
  if (escolhido.toDateString() === agora.toDateString()) return agora.toISOString();
  if (escolhido > agora) throw erro('A data não pode estar no futuro.');
  const anterior = new Date(ultimo);
  if (escolhido.toDateString() === anterior.toDateString()) return (escolhido > anterior ? escolhido : anterior).toISOString();
  if (escolhido < anterior) throw erro(`A data não pode ser anterior ao último registro, de ${anterior.toLocaleDateString('pt-BR')}.`);
  return escolhido.toISOString();
}

function listarCandidaturas(parametros: URLSearchParams) {
  const filtro = validar(esquemaFiltroCandidaturas, Object.fromEntries(parametros));
  const todas = estado.candidaturas.map(resumir);
  const busca = filtro.busca?.toLowerCase();
  const itens = todas
    .filter((c) => (!filtro.status || c.status === filtro.status) && (!filtro.cobrar || c.cobrar))
    .filter((c) => !busca || `${c.cargo} ${c.empresa ?? ''}`.toLowerCase().includes(busca))
    .sort((a, b) => Date.parse(b.ultimoEventoEm) - Date.parse(a.ultimoEventoEm));
  return {
    itens,
    totais: Object.fromEntries(esquemaStatus.options.map((s) => [s, todas.filter((c) => c.status === s).length])),
    paraCobrar: todas.filter((c) => c.cobrar).length,
  };
}

function preparacao(vagaId: number, idioma: string | null): Preparacao {
  const vaga = vagaPorId(vagaId);
  const prontas = estado.respostas[String(vaga.id)];
  if (!prontas) {
    throw new ErroDemo(
      409,
      'DEMO',
      'Na demonstração, as respostas existem só para as vagas que vieram com ela. No radar de verdade, elas saem do seu perfil.',
    );
  }
  return idioma === 'en' || (idioma === null && prontas.pt.idiomaDaVaga === 'en') ? prontas.en : prontas.pt;
}

const desligado = (oque: string) =>
  new ErroDemo(403, 'DEMO', `${oque} fica desligado na demonstração. O Radar de Vagas real roda no computador de quem usa.`);

type Rota = [string, RegExp, (partes: string[], corpo: unknown, parametros: URLSearchParams) => unknown];

const id = (partes: string[]) => Number(partes[0]);

const ROTAS: Rota[] = [
  ['GET', /^\/api\/perfil$/, () => ({ perfil: estado.perfil })],
  [
    'PUT',
    /^\/api\/perfil$/,
    (_, corpo) => {
      estado.perfil = validar(esquemaPerfil, corpo);
      return {
        perfil: estado.perfil,
        notasMudadas: avaliarTodas(estado.perfil),
      };
    },
  ],
  ['GET', /^\/api\/curriculos$/, () => estado.curriculos],
  [
    'POST',
    /^\/api\/curriculos$/,
    () => {
      throw desligado('Enviar currículo');
    },
  ],
  [
    'DELETE',
    /^\/api\/curriculos\/(\d+)$/,
    () => {
      throw desligado('Apagar currículo');
    },
  ],
  ['GET', /^\/api\/top$/, () => top()],
  ['GET', /^\/api\/vagas$/, (_, __, parametros) => listarVagas(parametros)],
  [
    'POST',
    /^\/api\/vagas$/,
    (_, corpo) => {
      const nova = validar(esquemaNovaVaga, corpo);
      const url = normalizarLink(nova.url);
      if (estado.vagas.some((v) => v.url === url)) throw new ErroDemo(409, 'VAGA_REPETIDA', 'Uma vaga com este link já está no radar.');
      const descricao = limparTexto(nova.descricao);
      return criarVaga({
        fonte: 'manual',
        url,
        titulo: limparTexto(nova.titulo),
        empresa: nova.empresa ? limparTexto(nova.empresa) || null : null,
        local: null,
        descricao,
        resumida: false,
      });
    },
  ],
  ['GET', /^\/api\/vagas\/(\d+)$/, (p) => vagaPorId(id(p))],
  [
    'PATCH',
    /^\/api\/vagas\/(\d+)$/,
    (p, corpo) => {
      const vaga = vagaPorId(id(p));
      if (vaga.fonte !== 'manual')
        throw new ErroDemo(409, 'VAGA_NAO_EDITAVEL', 'Só dá para editar vagas que você adicionou. As coletadas seguem o anúncio.');
      const edicao = validar(esquemaEdicaoVaga, corpo);
      Object.assign(vaga, {
        ...(edicao.url !== undefined && { url: normalizarLink(edicao.url) }),
        ...(edicao.titulo !== undefined && {
          titulo: limparTexto(edicao.titulo),
        }),
        ...(edicao.empresa !== undefined && {
          empresa: limparTexto(edicao.empresa) || null,
        }),
        ...(edicao.descricao !== undefined && {
          descricao: limparTexto(edicao.descricao),
        }),
      });
      Object.assign(vaga, avaliarVaga({ ...vaga, colada: true, idade: null }, estado.perfil));
      return vaga;
    },
  ],
  [
    'PUT',
    /^\/api\/vagas\/(\d+)\/link$/,
    (p, corpo) => {
      const vaga = vagaPorId(id(p));
      if (vaga.url !== null) throw new ErroDemo(409, 'VAGA_JA_TEM_LINK', 'Esta vaga já tem link.');
      const url = normalizarLink(validar(esquemaLinkDaVaga, corpo).url);
      if (estado.vagas.some((v) => v.url === url)) throw new ErroDemo(409, 'VAGA_REPETIDA', 'Uma vaga com este link já está no radar.');
      vaga.url = url;
      return vaga;
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/pular$/,
    (p, corpo) => {
      const vaga = vagaPorId(id(p));
      if (vaga.situacao !== 'nova') throw new ErroDemo(409, 'VAGA_JA_DECIDIDA', 'Essa vaga já foi pulada ou autorizada.');
      Object.assign(vaga, {
        situacao: 'pulada',
        motivoPulo: validar(esquemaPulo, corpo).motivo,
      });
      return vaga;
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/desfazer-pulo$/,
    (p) => {
      const vaga = vagaPorId(id(p));
      if (vaga.situacao !== 'pulada') throw new ErroDemo(409, 'VAGA_NAO_PULADA', 'Essa vaga não está entre as puladas.');
      Object.assign(vaga, { situacao: 'nova', motivoPulo: null });
      return vaga;
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/encerrar$/,
    (p) => {
      const vaga = vagaPorId(id(p));
      if (vaga.situacao === 'encerrada' || vaga.candidaturaStatus === 'encerrada') {
        throw new ErroDemo(409, 'JA_ENCERRADA', 'Essa vaga já está marcada como encerrada.');
      }
      if (vaga.candidaturaId !== null) {
        const c = candidaturaPorId(vaga.candidaturaId);
        if (!STATUS_QUE_A_VAGA_ENCERRADA_FECHA.includes(c.status)) {
          throw new ErroDemo(
            409,
            'CANDIDATURA_EM_ANDAMENTO',
            `A candidatura está como "${c.status}" e não muda sozinha. Se o processo acabou, mude o status na página da candidatura.`,
          );
        }
        registrarEvento(
          c,
          { tipo: 'mudanca_status', deStatus: c.status, paraStatus: 'encerrada', observacao: 'A vaga foi encerrada.' },
          undefined,
        );
      } else if (vaga.situacao === 'pulada') {
        throw new ErroDemo(409, 'VAGA_PULADA', 'Devolva a vaga à fila antes de marcar como encerrada.');
      } else {
        vaga.situacao = 'encerrada';
      }
      return vaga;
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/desfazer-encerramento$/,
    (p) => {
      const vaga = vagaPorId(id(p));
      const naoDa = new ErroDemo(409, 'VAGA_NAO_ENCERRADA', 'Essa vaga não está marcada como encerrada.');
      if (vaga.candidaturaId !== null) {
        const c = candidaturaPorId(vaga.candidaturaId);
        const ultimo = c.eventos.at(-1);
        if (c.status !== 'encerrada' || ultimo?.paraStatus !== 'encerrada' || !ultimo.deStatus) throw naoDa;
        registrarEvento(
          c,
          { tipo: 'mudanca_status', deStatus: 'encerrada', paraStatus: ultimo.deStatus, observacao: 'Encerramento desfeito.' },
          undefined,
        );
      } else if (vaga.situacao === 'encerrada') {
        vaga.situacao = 'nova';
      } else {
        throw naoDa;
      }
      return vaga;
    },
  ],
  ['GET', /^\/api\/vagas\/(\d+)\/respostas$/, (p, _, parametros) => preparacao(id(p), parametros.get('idioma'))],
  [
    'PUT',
    /^\/api\/vagas\/(\d+)\/respostas$/,
    (p, corpo) => {
      const edicao = validar(esquemaEdicaoResposta, corpo);
      const lista = preparacao(id(p), edicao.idioma).respostas;
      const resposta = lista.find((r) => r.pergunta === edicao.pergunta);
      if (!resposta) throw naoEncontrada('Essa pergunta');
      if (edicao.texto !== null)
        Object.assign(resposta, {
          texto: edicao.texto,
          editada: true,
          falta: null,
        });
      else resposta.editada = false;
      return resposta;
    },
  ],
  [
    'GET',
    /^\/api\/vagas\/(\d+)\/candidaturas-recentes$/,
    (p) => {
      const { empresa } = vagaPorId(id(p));
      if (!empresa) return { recentes: [] };
      const desde = Date.now() - DIAS_MESMA_EMPRESA * DIA;
      const recentes = estado.candidaturas.filter(
        (c) => c.empresa !== null && chaveDaEmpresa(c.empresa) === chaveDaEmpresa(empresa) && Date.parse(c.autorizadaEm) >= desde,
      );
      return {
        recentes: recentes.map(({ id: cid, cargo, empresa: nome, status, autorizadaEm, enviadaEm }) => ({
          id: cid,
          cargo,
          empresa: nome,
          status,
          autorizadaEm,
          enviadaEm,
        })),
      };
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/autorizar$/,
    (p, corpo) => {
      const vaga = vagaPorId(id(p));
      const { idioma, curriculoId } = validar(esquemaAutorizacao, corpo);
      exigirNaFila(vaga, 'autorizar');
      const pronta = preparacao(vaga.id, idioma);
      return novaCandidatura(
        vaga,
        curriculoId,
        { idioma: pronta.idioma, respostas: structuredClone(pronta.respostas) },
        'autorizada',
        null,
      );
    },
  ],
  [
    'POST',
    /^\/api\/vagas\/(\d+)\/ja-me-candidatei$/,
    (p, corpo) => {
      const vaga = vagaPorId(id(p));
      const { curriculoId } = validar(esquemaCandidaturaDireta, corpo);
      exigirNaFila(vaga, 'registrar a candidatura');
      const idioma = curriculoPorId(curriculoId).idioma;
      return novaCandidatura(
        vaga,
        curriculoId,
        { idioma, respostas: [] },
        'enviada',
        'Candidatura feita direto no site, sem autorizar antes.',
      );
    },
  ],
  ['GET', /^\/api\/candidaturas$/, (_, __, parametros) => listarCandidaturas(parametros)],
  ['GET', /^\/api\/candidaturas\/(\d+)$/, (p) => detalhar(candidaturaPorId(id(p)))],
  [
    'PATCH',
    /^\/api\/candidaturas\/(\d+)$/,
    (p, corpo) => {
      const c = candidaturaPorId(id(p));
      c.anotacoes = validar(esquemaAnotacoes, corpo).anotacoes.trim();
      return detalhar(c);
    },
  ],
  [
    'POST',
    /^\/api\/candidaturas\/(\d+)\/status$/,
    (p, corpo) => {
      const c = candidaturaPorId(id(p));
      const { status, observacao, data } = validar(esquemaMudancaStatus, corpo);
      if (c.status === status) throw new ErroDemo(409, 'MESMO_STATUS', 'A candidatura já está com esse status.');
      return registrarEvento(
        c,
        {
          tipo: 'mudanca_status',
          deStatus: c.status,
          paraStatus: status,
          observacao: observacao || null,
        },
        data,
      );
    },
  ],
  [
    'POST',
    /^\/api\/candidaturas\/(\d+)\/cobrancas$/,
    (p, corpo) => {
      const c = candidaturaPorId(id(p));
      const { observacao, data } = validar(esquemaCobranca, corpo);
      if (!STATUS_QUE_ESPERAM_RETORNO.includes(c.status)) {
        throw new ErroDemo(409, 'SEM_COBRANCA', 'Só dá para cobrar depois de enviar, e antes de uma oferta ou recusa.');
      }
      return registrarEvento(
        c,
        {
          tipo: 'cobranca',
          deStatus: c.status,
          paraStatus: null,
          observacao: observacao || null,
        },
        data,
      );
    },
  ],
  [
    'POST',
    /^\/api\/candidaturas\/(\d+)\/desfazer$/,
    (p) => {
      const c = candidaturaPorId(id(p));
      const direta = c.eventos.length === 1 && c.eventos[0]?.paraStatus === 'enviada';
      if (!direta || Date.now() - Date.parse(c.autorizadaEm) > MINUTOS_PARA_DESFAZER * 60_000) {
        throw new ErroDemo(409, 'NAO_DA_PARA_DESFAZER', 'Não dá mais para desfazer. Se precisar, mude o status na página da candidatura.');
      }
      estado.candidaturas = estado.candidaturas.filter((outra) => outra.id !== c.id);
      Object.assign(vagaPorId(c.vagaId), {
        situacao: 'nova',
        candidaturaId: null,
        candidaturaStatus: null,
      });
      return {};
    },
  ],
  [
    'POST',
    /^\/api\/localizador$/,
    (_, corpo) => {
      const { texto } = validar(
        z.object({
          texto: z.string().trim().min(1, 'Cole a mensagem ou o nome da empresa.').max(20_000),
        }),
        corpo,
      );
      const links = (c: Candidatura) => [c.vaga.url, c.vaga.urlCandidatura].filter((link) => link !== null);
      const resultado = localizar(
        texto,
        estado.candidaturas.map((c) => ({
          id: c.id,
          empresa: c.empresa,
          cargo: c.cargo,
          autorizadaEm: new Date(c.autorizadaEm),
          enviadaEm: c.enviadaEm ? new Date(c.enviadaEm) : null,
          links: links(c),
        })),
      );
      return {
        certeza: resultado.certeza,
        alertas: resultado.alertas,
        candidatas: resultado.candidatas.flatMap(({ id: cid, pontos, motivos }) => {
          const c = estado.candidaturas.find((outra) => outra.id === cid);
          return c ? [{ candidatura: resumir(c), pontos, motivos }] : [];
        }),
      };
    },
  ],
  [
    'GET',
    /^\/api\/empresas$/,
    () => {
      const abertas: VagaAberta[] = estado.vagas
        .filter((v) => v.empresa && v.encerradaEm === null && v.situacao !== 'encerrada' && !v.repetidaDe)
        .sort((a, b) => Date.parse(b.criadaEm) - Date.parse(a.criadaEm))
        .map((v) => ({
          id: v.id,
          titulo: v.titulo,
          empresa: v.empresa ?? '',
          descricao: v.descricao,
          nota: v.nota,
          vistaEm: v.criadaEm,
          criadaEm: v.criadaEm,
        }));
      return estado.empresas.map((empresa) => ({ ...empresa, ...vagasAbertasDaEmpresa(empresa, abertas) }));
    },
  ],
  [
    'POST',
    /^\/api\/empresas\/acompanhar$/,
    (_, corpo) => {
      const vaga = vagaPorId(validar(esquemaAcompanhar, corpo).vagaId);
      if (!vaga.empresa) throw new ErroDemo(409, 'SEM_EMPRESA', 'A vaga não diz a empresa. Não dá para acompanhar.');
      const existente = estado.empresas.find((e) => chaveDaEmpresa(e.empresa) === chaveDaEmpresa(vaga.empresa ?? ''));
      if (existente) return { empresa: existente, nova: false };
      const empresa = {
        empresa: vaga.empresa,
        cidade: vaga.local ?? 'Não informada',
        ondePublica: 'No próprio site',
        ...(vaga.url && { link: vaga.url }),
      };
      estado.empresas.push({
        ...empresa,
        candidaturas: 0,
        ultimaCandidatura: null,
        vagas: [],
        totalDeVagas: 0,
        ultimaVagaVistaEm: null,
        meAvisar: false,
      });
      return { empresa, nova: true };
    },
  ],
  ['GET', /^\/api\/respostas-salvas$/, () => estado.respostasSalvas],
  [
    'PATCH',
    /^\/api\/respostas-salvas\/(\d+)$/,
    (p, corpo) => {
      const resposta = estado.respostasSalvas.respostas.find((r) => r.id === id(p));
      if (!resposta) throw naoEncontrada('Essa resposta');
      Object.assign(resposta, {
        texto: validar(esquemaEdicaoRespostaSalva, corpo).texto,
        atualizadaEm: new Date().toISOString(),
      });
      return resposta;
    },
  ],
  [
    'DELETE',
    /^\/api\/respostas-salvas\/(\d+)$/,
    (p) => {
      estado.respostasSalvas.respostas = estado.respostasSalvas.respostas.filter((r) => r.id !== id(p));
      return {};
    },
  ],
  ['GET', /^\/api\/coletas\/ultimas$/, () => estado.coletas],
  [
    'POST',
    /^\/api\/coletas$/,
    () => {
      throw desligado('A busca de vagas novas');
    },
  ],
  [
    'POST',
    /^\/api\/analisar$/,
    (_, corpo) => {
      const { texto } = validar(esquemaTextoParaAnalisar, corpo);
      return {
        vagas: extrairVagas(texto, { insistir: true }).map((vaga) => {
          const mesma = mesmaVaga(vaga.link, vaga.empresa, vaga.titulo);
          return {
            ...vaga,
            avaliacao: avaliarVaga(
              {
                ...vaga,
                tags: [],
                resumida: vaga.descricao.length < 800,
                colada: true,
                idade: null,
                conferirGolpe: true,
              },
              estado.perfil,
            ),
            jaNoRadar: mesma ? { id: mesma.id, titulo: mesma.titulo, situacao: mesma.situacao } : null,
          };
        }),
      };
    },
  ],
  [
    'POST',
    /^\/api\/analisar\/salvar$/,
    (_, corpo) => {
      const dados = validar(esquemaVagaParaSalvar, corpo);
      const url = dados.link === null ? null : normalizarLink(dados.link);
      const titulo = limparTexto(dados.titulo);
      const empresa = dados.empresa ? limparTexto(dados.empresa) || null : null;
      const mesma = mesmaVaga(url, empresa, titulo);
      if (mesma) {
        if (mesma.fonte !== FONTE_ANALISADA && !mesma.origens.some((o) => o.fonte === FONTE_ANALISADA))
          mesma.origens.push({ fonte: FONTE_ANALISADA, url });
        return { vagaId: mesma.id, jaExistia: true };
      }
      const descricao = limparTexto(dados.descricao);
      const local = dados.local ? limparTexto(dados.local) || null : null;
      return {
        vagaId: criarVaga({
          fonte: FONTE_ANALISADA,
          url,
          titulo,
          empresa,
          local,
          descricao,
          resumida: descricao.length < 800,
        }).id,
        jaExistia: false,
      };
    },
  ],
  [
    'POST',
    /^\/api\/analisar\/imagem$/,
    () => {
      throw desligado('Ler o texto de prints');
    },
  ],
];

/** Responde como a API responderia. Cópia profunda na saída: a tela nunca mexe no estado por fora. */
export function responder(metodo: string, endereco: string, corpo: unknown): unknown {
  const [caminho = '', busca = ''] = endereco.split('?');
  for (const [verbo, padrao, fazer] of ROTAS) {
    const achado = verbo === metodo ? padrao.exec(caminho) : null;
    if (achado) return structuredClone(fazer(achado.slice(1), corpo, new URLSearchParams(busca)));
  }
  throw desligado('Esta parte do radar');
}
