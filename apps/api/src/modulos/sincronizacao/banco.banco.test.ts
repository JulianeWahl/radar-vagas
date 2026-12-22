import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { TABELAS_DA_COLETA, TABELAS_EM_PARTE, TABELAS_SUAS, criarBancoDaSincronizacao } from './banco';

const prisma = criarPrisma(urlBancoDeTeste());
const banco = criarBancoDaSincronizacao(prisma);

async function esvaziar() {
  await banco.substituir({});
}

async function semear() {
  await prisma.perfil.create({
    data: {
      id: 1,
      nome: 'Ana Exemplo',
      cidadesProximas: ['Cidade Exemplo'],
      habilidades: { create: [{ nome: 'React', grupo: 'principal' }] },
    },
  });
  const vaga = await prisma.vaga.create({
    data: {
      fonte: 'github',
      idExterno: 'a1',
      url: 'https://exemplo.test/a1',
      titulo: 'Dev Júnior',
      descricao: 'Texto.',
      niveis: ['junior'],
      tags: ['react'],
      motivos: [{ texto: 'React', pontos: 10 }],
    },
  });
  const repetida = await prisma.vaga.create({
    data: {
      fonte: 'email',
      idExterno: 'b2',
      titulo: 'Dev Júnior',
      descricao: 'Texto.',
      repetidaDeId: vaga.id,
      situacao: 'pulada',
      motivoPulo: 'Longe.',
    },
  });
  await prisma.origemVaga.create({ data: { vagaId: vaga.id, fonte: 'email', url: 'https://exemplo.test/outra' } });
  const curriculo = await prisma.curriculo.create({
    data: {
      nome: 'cv.pdf',
      idioma: 'pt',
      formato: 'pdf',
      arquivo: '0b5d2f6e-1c2a-4e3b-9d4c-5a6b7c8d9e0f.pdf',
      hash: 'f'.repeat(64),
      tamanho: 10,
    },
  });
  const candidatura = await prisma.candidatura.create({
    data: { vagaId: vaga.id, curriculoId: curriculo.id, cargo: 'Dev Júnior', copiaVaga: { titulo: 'Dev Júnior' }, copiaRespostas: [] },
  });
  await prisma.eventoCandidatura.create({
    data: { candidaturaId: candidatura.id, tipo: 'mudanca_status', paraStatus: 'enviada', ocorridoEm: new Date('2026-12-01T10:00:00Z') },
  });
  await prisma.respostaSalva.create({ data: { pergunta: 'Aceita PJ?', texto: 'Sim.' } });
  await prisma.coleta.create({
    data: { fonte: 'github', iniciadaEm: new Date(), terminadaEm: new Date(), resultado: 'sucesso', novas: 2 },
  });
  await prisma.topDoDia.create({ data: { dia: new Date('2026-12-01'), tamanho: 1, itens: { create: [{ vagaId: vaga.id, posicao: 1 }] } } });
  await prisma.grupoTelegram.create({ data: { id: '-1001', nome: 'Grupo Exemplo', escolhido: true, ultimaMensagemId: 50 } });
  return { vaga, repetida };
}

beforeEach(esvaziar);
afterAll(async () => {
  await esvaziar();
  await prisma.$disconnect();
});

describe('banco da sincronização', () => {
  it('toda tabela do banco tem uma decisão: sua, em parte ou da coleta', async () => {
    const decididas = [...TABELAS_SUAS, ...TABELAS_EM_PARTE, ...TABELAS_DA_COLETA].sort();
    expect(await banco.tabelas()).toEqual(decididas);
  });

  it('lê tudo, troca tudo e volta igual, com ligações, listas, JSON e datas', async () => {
    await semear();
    const antes = await banco.ler();
    const impressao = await banco.impressao('');
    await esvaziar();
    expect((await banco.impressao('')).vazia).toBe(true);
    await banco.substituir(antes);
    expect(await banco.ler()).toEqual(antes);
    expect((await banco.impressao('')).hash).toBe(impressao.hash);
  });

  it('o próximo id continua depois do maior que veio do pacote', async () => {
    const { repetida } = await semear();
    await banco.substituir(await banco.ler());
    const nova = await prisma.vaga.create({ data: { fonte: 'github', idExterno: 'c3', titulo: 'Outra', descricao: 'x' } });
    expect(nova.id).toBeGreaterThan(repetida.id);
  });

  it('a coleta não muda a impressão; pular uma vaga ou salvar uma resposta muda', async () => {
    const { vaga } = await semear();
    const inicial = (await banco.impressao('')).hash;

    await prisma.coleta.create({
      data: { fonte: 'email', iniciadaEm: new Date(), terminadaEm: new Date(), resultado: 'falha', erro: 'sem rede' },
    });
    await prisma.vaga.update({ where: { id: vaga.id }, data: { vistaEm: new Date(), nota: 80, descarte: 'Sênior.' } });
    await prisma.vaga.create({ data: { fonte: 'github', idExterno: 'nova', titulo: 'Coletada', descricao: 'x' } });
    await prisma.grupoTelegram.update({ where: { id: '-1001' }, data: { ultimaMensagemId: 99 } });
    expect((await banco.impressao('')).hash).toBe(inicial);

    await prisma.vaga.update({ where: { id: vaga.id }, data: { situacao: 'pulada' } });
    const depoisDePular = (await banco.impressao('')).hash;
    expect(depoisDePular).not.toBe(inicial);

    await prisma.respostaSalva.create({ data: { pergunta: 'Pode viajar?', texto: 'Sim.' } });
    expect((await banco.impressao('')).hash).not.toBe(depoisDePular);
    expect((await banco.impressao('outro arquivo')).hash).not.toBe((await banco.impressao('')).hash);
  });

  it('lista as migrações aplicadas e os currículos usados', async () => {
    await semear();
    expect((await banco.migracoes()).length).toBeGreaterThan(5);
    expect(await banco.arquivosDeCurriculo()).toEqual(['0b5d2f6e-1c2a-4e3b-9d4c-5a6b7c8d9e0f.pdf']);
  });
});
