import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { esquemaFiltroVagas, esquemaPerfil } from '@radar/contratos';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { VagaColetada } from '../../fontes/fonte';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioCurriculos } from '../curriculos/repositorio';
import { criarServicoCurriculos } from '../curriculos/servico';
import { criarRepositorioPerfil } from '../perfil/repositorio';
import { criarRepositorioRespostas } from '../respostas/repositorio';
import { criarServicoRespostas } from '../respostas/servico';
import { criarRepositorioVagas } from '../vagas/repositorio';
import { criarServicoVagas } from '../vagas/servico';
import { criarRepositorioCandidaturas } from './repositorio';
import { criarServicoCandidaturas } from './servico';

const prisma = criarPrisma(urlBancoDeTeste());
const perfis = criarRepositorioPerfil(prisma);
const vagas = criarServicoVagas(criarRepositorioVagas(prisma), () => Promise.resolve(0));
const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: 1,
  idiomas: [],
  apresentacaoPt: 'Sou a Juliane.',
  habilidades: [{ nome: 'React', grupo: 'principal' }],
  experiencias: [{ tipo: 'projeto_pessoal', nome: 'Loja', descricaoPt: 'Telas.', habilidades: ['React'] }],
});

// Relógio controlado: o follow-up depende dos dias que passam.
let agora: Date;
const dia = (d: number, hora = 10) => new Date(2026, 11, d, hora);

let pasta: string;
let curriculos: ReturnType<typeof criarServicoCurriculos>;
let respostas: ReturnType<typeof criarServicoRespostas>;
let candidaturas: ReturnType<typeof criarServicoCandidaturas>;
let vagaId: number;
let curriculoId: number;

beforeAll(async () => {
  pasta = await mkdtemp(join(tmpdir(), 'radar-candidaturas-'));
  curriculos = criarServicoCurriculos(criarRepositorioCurriculos(prisma), pasta);
  respostas = criarServicoRespostas(criarRepositorioRespostas(prisma), vagas, perfis, curriculos);
  candidaturas = criarServicoCandidaturas(criarRepositorioCandidaturas(prisma), vagas, respostas, curriculos, () => agora);
});
beforeEach(async () => {
  await prisma.candidatura.deleteMany();
  await prisma.curriculo.deleteMany();
  await prisma.vaga.deleteMany();
  await prisma.perfil.deleteMany();
  await perfis.salvar(perfil);
  agora = dia(1);
  vagaId = (await vagas.adicionar({ url: 'https://exemplo.com/1', titulo: 'Dev Júnior', empresa: 'Acme', descricao: 'Vaga com React.' })).id;
  curriculoId = (await curriculos.enviar({ nome: 'cv.pdf', idioma: 'pt' }, Buffer.from('%PDF-1.7 a'))).id;
});
afterAll(async () => {
  // Outros testes apagam vagas e currículos, que a candidatura trava.
  await prisma.candidatura.deleteMany();
  await rm(pasta, { recursive: true, force: true });
  await prisma.$disconnect();
});

const autorizar = (id = vagaId) => candidaturas.autorizar(id, { idioma: 'pt', curriculoId });

describe('autorizar', () => {
  it('grava as cópias, tira a vaga da fila e abre a linha do tempo', async () => {
    const criada = await autorizar();
    expect(criada).toMatchObject({
      cargo: 'Dev Júnior',
      empresa: 'Acme',
      status: 'autorizada',
      enviadaEm: null,
      curriculo: { id: curriculoId, nome: 'cv.pdf' },
      vaga: { titulo: 'Dev Júnior', descricao: 'Vaga com React.', url: 'https://exemplo.com/1' },
      respostas: { idioma: 'pt' },
      eventos: [{ tipo: 'mudanca_status', deStatus: null, paraStatus: 'autorizada' }],
    });
    expect(criada.respostas.respostas.find((r) => r.pergunta === 'apresentacao')?.texto).toBe('Sou a Juliane.');
    expect(await vagas.detalhar(vagaId)).toMatchObject({ situacao: 'autorizada', candidaturaId: criada.id });
  });

  it('mudar a vaga, o perfil ou a resposta depois não altera o histórico', async () => {
    const antes = await autorizar();
    await vagas.editar(vagaId, { titulo: 'Outro título', descricao: 'Texto novo.' });
    await perfis.salvar({ ...perfil, apresentacaoPt: 'Apresentação nova.' });
    await respostas.salvar(vagaId, { idioma: 'pt', pergunta: 'apresentacao', texto: 'Editada depois.' });
    const depois = await candidaturas.detalhar(antes.id);
    expect(depois.vaga).toEqual(antes.vaga);
    expect(depois.respostas).toEqual(antes.respostas);
    expect(depois.cargo).toBe('Dev Júnior');
  });

  it('recusa autorizar duas vezes, mesmo com dois cliques ao mesmo tempo', async () => {
    const resultados = await Promise.allSettled([autorizar(), autorizar()]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await expect(autorizar()).rejects.toMatchObject({ status: 409, codigo: 'JA_AUTORIZADA' });
    expect(await prisma.candidatura.count()).toBe(1);
  });

  it('recusa vaga pulada e currículo que não existe', async () => {
    const outra = await vagas.adicionar({ url: 'https://exemplo.com/2', titulo: 'Dev', descricao: 'Vaga.' });
    await expect(candidaturas.autorizar(outra.id, { idioma: 'pt', curriculoId: 999_999 })).rejects.toMatchObject({
      status: 400,
      campos: { curriculoId: [expect.any(String)] },
    });
    await vagas.pular(outra.id, 'Não quero');
    await expect(autorizar(outra.id)).rejects.toMatchObject({ status: 409, codigo: 'VAGA_PULADA' });
  });

  it('o currículo usado não pode ser apagado', async () => {
    await autorizar();
    await expect(curriculos.apagar(curriculoId)).rejects.toMatchObject({ status: 409, codigo: 'CURRICULO_EM_USO' });
    expect(await curriculos.buscar(curriculoId)).not.toBeNull();
  });
});

describe('status e follow-up', () => {
  it('registra cada mudança com data e marca quando foi enviada', async () => {
    const { id } = await autorizar();
    agora = dia(2);
    const enviada = await candidaturas.mudarStatus(id, { status: 'enviada', observacao: 'Pelo site' });
    expect(enviada).toMatchObject({ status: 'enviada', enviadaEm: dia(2).toISOString() });
    // Registrada hoje, mas a resposta chegou ontem.
    agora = dia(5);
    const respondeu = await candidaturas.mudarStatus(id, { status: 'respondeu', data: '2026-12-04' });
    expect(respondeu.eventos.map((e) => [e.paraStatus, e.ocorridoEm, e.observacao])).toEqual([
      ['autorizada', dia(1).toISOString(), null],
      ['enviada', dia(2).toISOString(), 'Pelo site'],
      ['respondeu', dia(4, 12).toISOString(), null],
    ]);
    expect(respondeu.eventos[2]).toMatchObject({ deStatus: 'enviada' });
  });

  it('recusa o mesmo status e data no futuro', async () => {
    const { id } = await autorizar();
    await expect(candidaturas.mudarStatus(id, { status: 'enviada', data: '2026-12-02' })).rejects.toMatchObject({
      status: 400,
      campos: { data: ['A data não pode estar no futuro.'] },
    });
    await candidaturas.mudarStatus(id, { status: 'enviada' });
    await expect(candidaturas.mudarStatus(id, { status: 'enviada' })).rejects.toMatchObject({ codigo: 'MESMO_STATUS' });
  });

  it('recusa data anterior ao último registro, e no mesmo dia fica depois dele', async () => {
    agora = dia(3, 15);
    const { id } = await autorizar();
    agora = dia(6);
    await expect(candidaturas.mudarStatus(id, { status: 'enviada', data: '2026-12-02' })).rejects.toMatchObject({
      campos: { data: ['A data não pode ser anterior ao último registro, de 03/12/2026.'] },
    });
    const enviada = await candidaturas.mudarStatus(id, { status: 'enviada', data: '2026-12-03' });
    expect(enviada.eventos.map((e) => e.paraStatus)).toEqual(['autorizada', 'enviada']);
    expect(enviada.enviadaEm).toBe(dia(3, 15).toISOString());
  });

  it('pede cobrança 7 dias depois do último evento, e a cobrança zera a contagem', async () => {
    const { id } = await autorizar();
    await candidaturas.mudarStatus(id, { status: 'enviada' });
    const cobrar = async () => (await candidaturas.detalhar(id)).cobrar;

    agora = dia(7, 23);
    expect(await cobrar()).toBe(false);
    agora = dia(8, 0);
    expect(await candidaturas.listar({ cobrar: true })).toMatchObject({ paraCobrar: 1, itens: [{ id, diasSemNovidade: 7 }] });

    const cobrada = await candidaturas.cobrar(id, { observacao: 'Mandei e-mail' });
    expect(cobrada).toMatchObject({ status: 'enviada', cobrar: false, diasSemNovidade: 0 });
    expect(cobrada.eventos.at(-1)).toMatchObject({ tipo: 'cobranca', deStatus: 'enviada', paraStatus: null });
    expect(await candidaturas.listar({ cobrar: true })).toMatchObject({ paraCobrar: 0, itens: [] });
  });

  it('não pede cobrança antes de enviar nem depois de oferta ou recusa', async () => {
    const { id } = await autorizar();
    agora = dia(20);
    expect((await candidaturas.detalhar(id)).cobrar).toBe(false);
    await expect(candidaturas.cobrar(id, {})).rejects.toMatchObject({ status: 409, codigo: 'SEM_COBRANCA' });
    await candidaturas.mudarStatus(id, { status: 'recusada', data: '2026-12-15' });
    expect((await candidaturas.detalhar(id)).cobrar).toBe(false);
  });

  it.each(['recusada', 'encerrada'] as const)('%s sai de Falta enviar e da cobrança, e a vaga não volta ao Top 10', async (status) => {
    const { id } = await autorizar();
    expect((await candidaturas.listar({ status: 'autorizada', cobrar: false })).itens).toHaveLength(1);
    await candidaturas.mudarStatus(id, { status });
    agora = dia(20);
    expect((await candidaturas.listar({ status: 'autorizada', cobrar: false })).itens).toEqual([]);
    expect(await candidaturas.listar({ cobrar: true })).toMatchObject({ itens: [], paraCobrar: 0 });
    expect(await vagas.detalhar(vagaId)).toMatchObject({ situacao: 'autorizada', candidaturaStatus: status });
  });
});

it('lista com totais, filtra por status e busca, e guarda anotações', async () => {
  const { id } = await autorizar();
  const outra = await vagas.adicionar({ url: 'https://exemplo.com/3', titulo: 'Front-end', empresa: 'Beta', descricao: 'Vaga.' });
  await autorizar(outra.id);
  await candidaturas.mudarStatus(id, { status: 'enviada' });

  expect(await candidaturas.listar({ cobrar: false })).toMatchObject({ totais: { autorizada: 1, enviada: 1, oferta: 0 } });
  expect((await candidaturas.listar({ status: 'enviada', cobrar: false })).itens.map((c) => c.id)).toEqual([id]);
  expect((await candidaturas.listar({ busca: 'beta', cobrar: false })).itens.map((c) => c.empresa)).toEqual(['Beta']);
  expect((await candidaturas.listar({ busca: 'front', cobrar: false })).itens).toHaveLength(1);

  expect(await candidaturas.anotar(id, '  Falar com a Maria.  ')).toMatchObject({ anotacoes: 'Falar com a Maria.' });
  await expect(candidaturas.anotar(999_999, 'x')).rejects.toMatchObject({ status: 404 });
});

it('quem me respondeu: acha pela empresa guardada na cópia e traz o resumo', async () => {
  const { id } = await autorizar();
  const outra = await vagas.adicionar({ url: 'https://beta.com/vaga', titulo: 'Front-end', empresa: 'Beta', descricao: 'Vaga.' });
  await autorizar(outra.id);
  // A vaga original mudou de nome, mas o localizador usa o que foi guardado.
  await vagas.editar(vagaId, { empresa: 'Outro nome' });
  expect(await candidaturas.localizar('Oi, aqui é da Acme! Sobre a vaga https://exemplo.com/1, podemos conversar?')).toMatchObject({
    certeza: 'clara',
    candidatas: [{ candidatura: { id, empresa: 'Acme', status: 'autorizada' }, motivos: ['Cita o link da vaga', 'Cita a empresa Acme'] }],
    alertas: [],
  });
});

describe('enviei pelo painel da extensão', () => {
  it('marca como enviada com a data e guarda a cópia do formulário', async () => {
    const { id } = await autorizar();
    agora = dia(2);
    const campos = [
      { rotulo: 'Nome completo', valor: 'Juliane Demo' },
      { rotulo: 'Currículo', valor: 'curriculo-juliane-demo.pdf' },
    ];
    const enviada = await candidaturas.registrarEnvioPelaExtensao(id, { campos });
    expect(enviada).toMatchObject({ status: 'enviada', enviadaEm: dia(2).toISOString(), preenchimento: campos });
    expect(enviada.eventos.at(-1)).toMatchObject({ paraStatus: 'enviada', observacao: 'Enviada pelo painel da extensão.' });
  });

  it('recusa quando a candidatura já saiu de Falta enviar, sem trocar a cópia', async () => {
    const { id } = await autorizar();
    await candidaturas.mudarStatus(id, { status: 'enviada' });
    await expect(candidaturas.registrarEnvioPelaExtensao(id, { campos: [] })).rejects.toMatchObject({
      status: 409,
      codigo: 'NAO_ESTA_EM_FALTA_ENVIAR',
    });
    expect((await candidaturas.detalhar(id)).preenchimento).toBeNull();
  });
});

describe('já me candidatei', () => {
  const direta = (id = vagaId) => candidaturas.registrarDireta(id, { curriculoId });

  it('cria a candidatura já como enviada, com a data de hoje e a cópia da vaga, e tira a vaga da fila', async () => {
    const criada = await direta();
    expect(criada).toMatchObject({
      status: 'enviada',
      enviadaEm: agora.toISOString(),
      autorizadaEm: agora.toISOString(),
      curriculo: { id: curriculoId },
      vaga: { titulo: 'Dev Júnior', url: 'https://exemplo.com/1' },
      respostas: { idioma: 'pt', respostas: [] },
      eventos: [{ tipo: 'mudanca_status', deStatus: null, paraStatus: 'enviada', observacao: 'Candidatura feita direto no site, sem autorizar antes.' }],
    });
    expect(await vagas.detalhar(vagaId)).toMatchObject({ situacao: 'autorizada', candidaturaId: criada.id });
  });

  it('recusa vaga que já tem candidatura, vaga pulada e dois cliques ao mesmo tempo', async () => {
    const resultados = await Promise.allSettled([direta(), direta()]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await expect(direta()).rejects.toMatchObject({ status: 409, codigo: 'JA_AUTORIZADA' });
    const outra = await vagas.adicionar({ url: 'https://exemplo.com/2', titulo: 'Dev', descricao: 'Vaga.' });
    await vagas.pular(outra.id, 'Não quero');
    await expect(direta(outra.id)).rejects.toMatchObject({ status: 409, codigo: 'VAGA_PULADA' });
  });

  it('desfazer apaga a candidatura e devolve a vaga à fila', async () => {
    const criada = await direta();
    agora = new Date(agora.getTime() + 5 * 60 * 1000);
    await candidaturas.desfazerDireta(criada.id);
    expect(await prisma.candidatura.count()).toBe(0);
    expect(await vagas.detalhar(vagaId)).toMatchObject({ situacao: 'nova', candidaturaId: null });
  });

  it('não desfaz depois de 10 minutos, depois de outro registro, nem uma candidatura autorizada', async () => {
    const criada = await direta();
    agora = new Date(agora.getTime() + 11 * 60 * 1000);
    await expect(candidaturas.desfazerDireta(criada.id)).rejects.toMatchObject({ codigo: 'NAO_DA_PARA_DESFAZER' });

    await prisma.candidatura.deleteMany();
    await prisma.vaga.update({ where: { id: vagaId }, data: { situacao: 'nova' } });
    const outra = await direta();
    await candidaturas.mudarStatus(outra.id, { status: 'respondeu' });
    await expect(candidaturas.desfazerDireta(outra.id)).rejects.toMatchObject({ codigo: 'NAO_DA_PARA_DESFAZER' });

    const segunda = await vagas.adicionar({ url: 'https://exemplo.com/3', titulo: 'Dev Pleno', descricao: 'Vaga.' });
    const autorizada = await autorizar(segunda.id);
    await expect(candidaturas.desfazerDireta(autorizada.id)).rejects.toMatchObject({ codigo: 'NAO_DA_PARA_DESFAZER' });
    expect(await prisma.candidatura.count()).toBe(2);
  });

  it('lista candidaturas na mesma empresa dos últimos 30 dias, ignorando acento e maiúsculas', async () => {
    await direta();
    const mesma = await vagas.adicionar({ url: 'https://exemplo.com/4', titulo: 'Dev Front', empresa: 'ACME', descricao: 'Vaga.' });
    const outraEmpresa = await vagas.adicionar({ url: 'https://exemplo.com/5', titulo: 'Dev', empresa: 'Outra', descricao: 'Vaga.' });
    expect((await candidaturas.recentesNaEmpresa(mesma.id)).recentes).toMatchObject([{ cargo: 'Dev Júnior', empresa: 'Acme', status: 'enviada' }]);
    expect((await candidaturas.recentesNaEmpresa(outraEmpresa.id)).recentes).toEqual([]);
    agora = dia(1 + 31);
    expect((await candidaturas.recentesNaEmpresa(mesma.id)).recentes).toEqual([]);
  });

  it('autorizada há mais de 30 dias, mas enviada há pouco, ainda conta', async () => {
    const antiga = await vagas.adicionar({ url: 'https://exemplo.com/6', titulo: 'Dev Web', empresa: 'Acme', descricao: 'Vaga.' });
    const candidatura = await autorizar(antiga.id);
    agora = dia(1 + 40);
    await candidaturas.mudarStatus(candidatura.id, { status: 'enviada' });
    const mesma = await vagas.adicionar({ url: 'https://exemplo.com/7', titulo: 'Dev Back', empresa: 'Acme', descricao: 'Vaga.' });
    expect((await candidaturas.recentesNaEmpresa(mesma.id)).recentes).toMatchObject([{ cargo: 'Dev Web', status: 'enviada', enviadaEm: dia(1 + 40).toISOString() }]);
  });
});

describe('vaga encerrada', () => {
  it('sem candidatura: tira a vaga da fila, e desfazer devolve', async () => {
    expect(await candidaturas.encerrarVaga(vagaId)).toMatchObject({ situacao: 'encerrada', candidaturaId: null });
    await expect(candidaturas.encerrarVaga(vagaId)).rejects.toMatchObject({ codigo: 'JA_ENCERRADA' });
    expect((await vagas.listar(esquemaFiltroVagas.parse({}))).totais).toMatchObject({ fila: 0, encerradas: 1 });

    expect(await candidaturas.desfazerEncerramento(vagaId)).toMatchObject({ situacao: 'nova' });
    await expect(candidaturas.desfazerEncerramento(vagaId)).rejects.toMatchObject({ codigo: 'VAGA_NAO_ENCERRADA' });
  });

  it('a coleta não devolve à fila a vaga que você encerrou', async () => {
    const repositorio = criarRepositorioVagas(prisma);
    const coletada: VagaColetada = {
      idExterno: '1',
      url: 'https://github.com/exemplo/vagas/issues/1',
      urlCandidatura: null,
      titulo: 'Dev Júnior Front',
      empresa: 'Fictícia',
      local: null,
      modelo: null,
      niveis: [],
      tags: [],
      descricao: 'Vaga com React.',
      resumida: false,
      publicadaEm: agora,
    };
    await repositorio.gravarColetadas('frontendbr', { vagas: [coletada], completa: true });
    const [vaga] = await prisma.vaga.findMany({ where: { fonte: 'frontendbr' } });
    await candidaturas.encerrarVaga(vaga!.id);
    await repositorio.gravarColetadas('frontendbr', { vagas: [{ ...coletada, descricao: 'Vaga com React e Node.' }], completa: true });
    expect(await vagas.detalhar(vaga!.id)).toMatchObject({ situacao: 'encerrada', descricao: 'Vaga com React e Node.' });
  });

  it('candidatura autorizada ou enviada fica como encerrada na linha do tempo, e desfazer volta ao status de antes', async () => {
    const candidatura = await autorizar();
    await candidaturas.mudarStatus(candidatura.id, { status: 'enviada' });
    agora = dia(3);
    expect(await candidaturas.encerrarVaga(vagaId)).toMatchObject({ situacao: 'autorizada', candidaturaStatus: 'encerrada' });
    const encerrada = await candidaturas.detalhar(candidatura.id);
    expect(encerrada).toMatchObject({ status: 'encerrada', ultimoEventoEm: dia(3).toISOString() });
    expect(encerrada.eventos.at(-1)).toMatchObject({ deStatus: 'enviada', paraStatus: 'encerrada', observacao: 'A vaga foi encerrada.' });

    expect(await candidaturas.desfazerEncerramento(vagaId)).toMatchObject({ candidaturaStatus: 'enviada' });
    const desfeita = await candidaturas.detalhar(candidatura.id);
    expect(desfeita.eventos.at(-1)).toMatchObject({ deStatus: 'encerrada', paraStatus: 'enviada', observacao: 'Encerramento desfeito.' });
    expect(desfeita.eventos).toHaveLength(4);
  });

  it('entrevista e oferta não mudam sozinhas, e vaga pulada precisa voltar à fila antes', async () => {
    const candidatura = await autorizar();
    for (const status of ['enviada', 'entrevista'] as const) await candidaturas.mudarStatus(candidatura.id, { status });
    await expect(candidaturas.encerrarVaga(vagaId)).rejects.toMatchObject({ codigo: 'CANDIDATURA_EM_ANDAMENTO' });
    expect((await candidaturas.detalhar(candidatura.id)).status).toBe('entrevista');

    const pulada = await vagas.adicionar({ url: 'https://exemplo.com/8', titulo: 'Dev Mobile', descricao: 'Vaga.' });
    await vagas.pular(pulada.id, 'Nível acima do meu');
    await expect(candidaturas.encerrarVaga(pulada.id)).rejects.toMatchObject({ codigo: 'VAGA_PULADA' });
  });
});
