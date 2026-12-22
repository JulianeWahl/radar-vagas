import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ErroApi } from '../../infra/erros';
import type { BancoDaSincronizacao } from './banco';
import { abrir } from './cripto';
import { criarArquivoDeEstado } from './estado';
import { desempacotar, empacotar } from './pacote';
import { criarServicoSincronizacao, type ServicoSincronizacao } from './servico';

const SENHA = 'senha de teste bem comprida';
const CURRICULO = '0b5d2f6e-1c2a-4e3b-9d4c-5a6b7c8d9e0f.pdf';
const SEGREDOS = {
  'telegram/sessao.sqlite': 'SEGREDO-SESSAO-TELEGRAM',
  'telegram/sessao.sqlite-journal': 'SEGREDO-DIARIO-TELEGRAM',
  'telegram/chaves.json': '{"apiId":1,"apiHash":"SEGREDO-HASH-TELEGRAM"}',
  'gmail-token.json': '{"refresh_token":"SEGREDO-TOKEN-GMAIL"}',
  'gmail-credencial.json': '{"client_secret":"SEGREDO-CREDENCIAL-GMAIL"}',
  '.env': 'DATABASE_URL=SEGREDO-ENV',
  'ocr/por.traineddata': 'dados do OCR',
};

type Linhas = Record<string, Record<string, unknown>[]>;

// Cada pacote passa pelo scrypt (128 MB, meio segundo): os testes daqui demoram mais que o padrão.
const DEVAGAR = { timeout: 60_000 };

// Um banco na memória: as tabelas "suas" são as que começam com S. A coleta (Coleta) não conta na impressão.
function bancoFalso(inicial: Linhas, migracoes = ['20260101_inicio']) {
  const estado = { tabelas: structuredClone(inicial) };
  const banco: BancoDaSincronizacao = {
    tabelas: () => Promise.resolve(Object.keys(estado.tabelas).sort()),
    migracoes: () => Promise.resolve(migracoes),
    ler: () => Promise.resolve(structuredClone(estado.tabelas)),
    arquivosDeCurriculo: () => Promise.resolve((estado.tabelas.Curriculo ?? []).map((linha) => String(linha.arquivo))),
    impressao: (extra) => {
      const suas = Object.entries(estado.tabelas).filter(([nome]) => nome !== 'Coleta');
      const vazia = extra === '' && suas.every(([, linhas]) => linhas.length === 0);
      return Promise.resolve({
        hash: createHash('sha256')
          .update(JSON.stringify(suas) + extra)
          .digest('hex'),
        vazia,
      });
    },
    substituir: (novas) => {
      estado.tabelas = structuredClone(novas);
      return Promise.resolve();
    },
  };
  return { banco, estado };
}

const comDados = (): Linhas => ({
  Coleta: [{ id: 1 }],
  Curriculo: [{ id: 1, arquivo: CURRICULO }],
  RespostaSalva: [{ id: 1, pergunta: 'Aceita PJ?', texto: 'Sim.' }],
});
const vazio = (): Linhas => ({ Coleta: [], Curriculo: [], RespostaSalva: [] });

let raiz: string;
let relogio: Date;

beforeEach(async () => {
  raiz = await mkdtemp(join(tmpdir(), 'radar-sinc-'));
  relogio = new Date('2026-12-20T12:00:00Z');
});
afterEach(async () => {
  await rm(raiz, { recursive: true, force: true });
});

async function computador(nome: string, linhas: Linhas, migracoes?: string[]) {
  const dados = join(raiz, nome, 'dados');
  await mkdir(join(dados, 'curriculos'), { recursive: true });
  await mkdir(join(raiz, 'drive'), { recursive: true });
  const { banco, estado } = bancoFalso(linhas, migracoes);
  for (const linha of linhas.Curriculo ?? []) await writeFile(join(dados, 'curriculos', String(linha.arquivo)), `PDF de ${nome}`);
  const servico = criarServicoSincronizacao({
    banco,
    arquivoDeEstado: criarArquivoDeEstado(dados),
    pastaDados: dados,
    pasta: join(raiz, 'drive'),
    agora: () => relogio,
  });
  return { dados, estado, servico };
}

async function erroDe(promessa: Promise<unknown>): Promise<ErroApi> {
  const erro = await promessa.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(erro instanceof ErroApi)) throw new Error(`Esperava ErroApi, veio ${String(erro)}`);
  return erro;
}

const importarDaPasta = (servico: ServicoSincronizacao, substituir = false) =>
  servico.importar({ senha: SENHA, substituir, origem: { tipo: 'pasta' } });

describe('o que entra no pacote', DEVAGAR, () => {
  it('nunca leva a sessão do Telegram, o token do Gmail nem o .env', async () => {
    const pc = await computador('pc', comDados());
    for (const [caminho, conteudo] of Object.entries(SEGREDOS)) {
      await mkdir(join(pc.dados, caminho, '..'), { recursive: true });
      await writeFile(join(pc.dados, caminho), conteudo);
    }
    await writeFile(join(pc.dados, '..', '.env'), 'DATABASE_URL=SEGREDO-ENV-RAIZ');
    await writeFile(join(pc.dados, 'curriculos', 'sem-registro.pdf'), 'arquivo solto');
    await writeFile(join(pc.dados, 'empresas-acompanhadas.json'), '[]');

    const { caminho } = await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    const pacote = await readFile(caminho ?? '');
    const aberto = await desempacotar(pacote, SENHA);
    expect(aberto.arquivos.map((a) => a.caminho).sort()).toEqual([`curriculos/${CURRICULO}`, 'empresas-acompanhadas.json']);

    const tudo = (await abrir(pacote, SENHA)).toString('latin1') + JSON.stringify(aberto);
    const { gunzipSync } = await import('node:zlib');
    const texto = gunzipSync(await abrir(pacote, SENHA)).toString('utf8');
    for (const marca of ['SEGREDO', 'sessao', 'gmail', '.env', 'sem-registro', 'ocr', 'sincronizacao.json']) {
      expect(texto).not.toContain(marca);
    }
    expect(tudo).not.toContain('SEGREDO');
    expect(pacote.includes(Buffer.from(SENHA))).toBe(false);
  });

  it('não guarda a senha em lugar nenhum de dados/', async () => {
    const pc = await computador('pc', comDados());
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    for (const nome of await readdir(pc.dados, { recursive: true })) {
      const caminho = join(pc.dados, nome);
      if (existsSync(caminho) && !nome.startsWith('curriculos')) {
        const conteudo = await readFile(caminho).catch(() => Buffer.alloc(0));
        expect(conteudo.includes(Buffer.from(SENHA))).toBe(false);
      }
    }
  });

  it('o importar recusa arquivos fora da lista, como a sessão do Telegram ou o .env', async () => {
    const notebook = await computador('notebook', vazio());
    await writeFile(join(notebook.dados, 'gmail-token.json'), 'token original');
    for (const caminho of ['../.env', 'telegram/sessao.sqlite', 'gmail-token.json', 'curriculos/../../.env', 'curriculos/nao-e-uuid.pdf']) {
      const forjado = await empacotar(
        {
          formato: 1,
          exportadoEm: relogio.toISOString(),
          migracoes: ['20260101_inicio'],
          impressao: 'a'.repeat(64),
          tabelas: vazio(),
          arquivos: [{ caminho, conteudo: Buffer.from('invasor') }],
        },
        SENHA,
      );
      const erro = await erroDe(
        notebook.servico.importar({
          senha: SENHA,
          substituir: true,
          origem: { tipo: 'arquivo', nome: 'x.radar', conteudo: forjado.toString('base64') },
        }),
      );
      expect(erro.codigo).toBe('PACOTE_INVALIDO');
    }
    expect(await readFile(join(notebook.dados, 'gmail-token.json'), 'utf8')).toBe('token original');
    expect(existsSync(join(notebook.dados, 'telegram'))).toBe(false);
  });
});

describe('importar', DEVAGAR, () => {
  it('leva os dados do PC para o notebook vazio, com os currículos', async () => {
    const pc = await computador('pc', comDados());
    const notebook = await computador('notebook', vazio());
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    relogio = new Date('2026-12-20T13:00:00Z');
    const resultado = await importarDaPasta(notebook.servico);
    expect(resultado.jaEstavaIgual).toBe(false);
    expect(notebook.estado.tabelas).toEqual(comDados());
    expect(await readFile(join(notebook.dados, 'curriculos', CURRICULO), 'utf8')).toBe('PDF de pc');
    expect(resultado.estado).toMatchObject({ mudancasNaoExportadas: false, ultimaImportacao: { arquivo: resultado.arquivo } });
    expect(resultado.arquivo).toMatch(/^radar-2026-12-20-\d{2}h00m00s\.radar$/);
  });

  it('recusa sobrescrever mudanças deste computador e diz qual é o mais novo', async () => {
    const pc = await computador('pc', comDados());
    const notebook = await computador('notebook', vazio());
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    await importarDaPasta(notebook.servico);

    // No notebook, você salva uma resposta nova. Depois, o PC exporta de novo.
    notebook.estado.tabelas.RespostaSalva?.push({ id: 2, pergunta: 'Pode viajar?', texto: 'Sim.' });
    relogio = new Date('2026-12-21T12:00:00Z');
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });

    const erro = await erroDe(importarDaPasta(notebook.servico));
    expect(erro.status).toBe(409);
    expect(erro.codigo).toBe('MUDANCAS_LOCAIS');
    expect(erro.message).toContain('Os dois mudaram');
    expect(notebook.estado.tabelas.RespostaSalva).toHaveLength(2);
    // A recusa não cria backup novo: só o da primeira importação.
    expect(await readdir(join(notebook.dados, 'backups'))).toHaveLength(1);
  });

  it('com "substituir", faz backup do banco atual antes, e o backup abre com a mesma senha', async () => {
    const pc = await computador('pc', comDados());
    const notebook = await computador('notebook', { ...vazio(), RespostaSalva: [{ id: 7, pergunta: 'Só no notebook', texto: 'Sim.' }] });
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });

    expect((await erroDe(importarDaPasta(notebook.servico))).message).toContain('nunca foi sincronizado');
    const resultado = await importarDaPasta(notebook.servico, true);
    expect(resultado.backup).toMatch(/^dados\/backups\/antes-de-importar-.+\.radar$/);
    const backup = await desempacotar(await readFile(join(notebook.dados, '..', resultado.backup ?? '')), SENHA);
    expect(backup.tabelas.RespostaSalva).toEqual([{ id: 7, pergunta: 'Só no notebook', texto: 'Sim.' }]);
    expect(notebook.estado.tabelas).toEqual(comDados());
  });

  it('troca os currículos que o banco usava, e deixa os outros arquivos da pasta', async () => {
    const pc = await computador('pc', comDados());
    const antigo = '11111111-2222-4333-8444-555555555555.pdf';
    const notebook = await computador('notebook', { ...vazio(), Curriculo: [{ id: 3, arquivo: antigo }] });
    await writeFile(join(notebook.dados, 'curriculos', 'solto.pdf'), 'fora do banco');
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    await importarDaPasta(notebook.servico, true);
    expect((await readdir(join(notebook.dados, 'curriculos'))).sort()).toEqual([CURRICULO, 'solto.pdf'].sort());
  });

  it('recusa um pacote mais antigo que a última sincronização', async () => {
    const pc = await computador('pc', comDados());
    const velho = await pc.servico.exportar({ senha: SENHA, salvarNaPasta: false });
    pc.estado.tabelas.RespostaSalva?.push({ id: 2, pergunta: 'Nova', texto: 'Sim.' });
    relogio = new Date('2026-12-21T12:00:00Z');
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    const erro = await erroDe(
      pc.servico.importar({
        senha: SENHA,
        substituir: false,
        origem: { tipo: 'arquivo', nome: velho.arquivo, conteudo: velho.conteudo ?? '' },
      }),
    );
    expect(erro.codigo).toBe('PACOTE_ANTIGO');
  });

  it('não troca nada quando os dados já são iguais', async () => {
    const pc = await computador('pc', comDados());
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    const resultado = await importarDaPasta(pc.servico);
    expect(resultado).toMatchObject({ jaEstavaIgual: true, backup: null });
  });

  it('recusa senha errada e pacote de outra versão do radar', async () => {
    const pc = await computador('pc', comDados());
    const notebook = await computador('notebook', vazio(), ['20260101_inicio', '20260201_nova']);
    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    expect(
      (await erroDe(notebook.servico.importar({ senha: 'senha errada mesmo', substituir: false, origem: { tipo: 'pasta' } }))).codigo,
    ).toBe('PACOTE_INVALIDO');
    expect((await erroDe(importarDaPasta(notebook.servico))).codigo).toBe('VERSAO_DIFERENTE');
  });
});

describe('aviso de mudanças não exportadas', DEVAGAR, () => {
  it('só avisa com mudança sua e mais de 1 dia desde a última sincronização', async () => {
    const pc = await computador('pc', comDados());
    expect(await pc.servico.estado()).toMatchObject({ mudancasNaoExportadas: true, avisar: false, ultimaExportacao: null });

    await pc.servico.exportar({ senha: SENHA, salvarNaPasta: true });
    relogio = new Date('2026-12-22T12:00:00Z');
    expect(await pc.servico.estado()).toMatchObject({ mudancasNaoExportadas: false, avisar: false });

    // Uma coleta nova não é mudança sua.
    pc.estado.tabelas.Coleta?.push({ id: 2 });
    expect(await pc.servico.estado()).toMatchObject({ mudancasNaoExportadas: false, avisar: false });

    pc.estado.tabelas.RespostaSalva?.push({ id: 2, pergunta: 'Nova', texto: 'Sim.' });
    expect(await pc.servico.estado()).toMatchObject({ mudancasNaoExportadas: true, avisar: true });

    relogio = new Date('2026-12-20T20:00:00Z');
    expect(await pc.servico.estado()).toMatchObject({ mudancasNaoExportadas: true, avisar: false });
  });
});
