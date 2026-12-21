import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarFonteGitHub, separarTitulo } from './github';
import { fonteVelrino } from './velrino';

function amostra(nome: string): Record<string, unknown>[] {
  const arquivo = resolve(import.meta.dirname, `amostras/${nome}.json`);
  return JSON.parse(readFileSync(arquivo, 'utf8')) as Record<string, unknown>[];
}

function responder(...paginas: unknown[]) {
  const busca = vi.fn(() => Promise.resolve(Response.json(paginas.shift() ?? [])));
  vi.stubGlobal('fetch', busca);
  return busca;
}

afterEach(() => vi.unstubAllGlobals());

describe('fonte do GitHub com respostas fictícias', () => {
  it('converte as vagas do frontendbr e ignora o aviso', async () => {
    responder(amostra('frontendbr'));
    const { vagas } = await criarFonteGitHub('frontendbr', 'frontendbr/vagas').buscar();
    expect(vagas).toHaveLength(2);
    expect(vagas[0]).toMatchObject({
      idExterno: '101',
      titulo: 'Full Cycle Developer (Júnior)',
      empresa: 'Exemplo Tech',
      local: 'Recife, Brasil',
      modelo: 'presencial',
      niveis: ['junior'],
      urlCandidatura: 'https://vagas.exemplo.com/jobs/full-cycle-101',
    });
  });

  it('converte as vagas do backend-br e ignora as regras', async () => {
    responder(amostra('backend-br'));
    const { vagas } = await criarFonteGitHub('backend-br', 'backend-br/vagas').buscar();
    expect(vagas.map((v) => [v.idExterno, v.niveis])).toEqual([
      ['203', ['estagio']],
      ['202', ['junior']],
      ['201', ['junior', 'pleno']],
    ]);
    expect(vagas.every((v) => v.modelo === 'remoto' && !/<\/?(p|h\d|li|ul)\b/.test(v.descricao))).toBe(true);
  });

  it('ignora pull request', async () => {
    responder([{ ...amostra('backend-br')[0], pull_request: {} }]);
    expect(await criarFonteGitHub('x', 'x/vagas').buscar()).toEqual({ vagas: [], completa: true });
  });

  it('busca a página seguinte quando a atual vem cheia', async () => {
    const [vaga] = amostra('backend-br');
    const busca = responder(Array.from({ length: 50 }, (_, i) => ({ ...vaga, number: i })), [{ ...vaga, number: 99 }]);
    expect((await criarFonteGitHub('x', 'x/vagas').buscar()).vagas).toHaveLength(51);
    expect(busca).toHaveBeenCalledTimes(2);
  });

  it('avisa que a busca não foi completa quando há páginas demais', async () => {
    const [vaga] = amostra('backend-br');
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json(Array.from({ length: 50 }, () => vaga))));
    expect((await criarFonteGitHub('x', 'x/vagas').buscar()).completa).toBe(false);
  });
});

describe('fonte velrino', () => {
  it('lê empresa, link e data das seções e junta os níveis sem repetir', async () => {
    const [junior, estagio] = amostra('velrino');
    const busca = responder([estagio], [], [junior, estagio]);
    const { vagas, completa } = await fonteVelrino.buscar();
    expect(completa).toBe(true);
    expect(vagas).toHaveLength(2);
    expect(vagas.find((v) => v.idExterno === '301')).toEqual({
      idExterno: '301',
      url: 'https://github.com/velrino/jobs/issues/301',
      urlCandidatura: 'https://exemplo.gupy.io/jobs/301',
      titulo: 'Junior Full Stack Engineer',
      empresa: 'Exemplo Tech',
      local: 'Brazil',
      modelo: 'remoto',
      niveis: ['junior'],
      tags: ['role:engineering', 'region:brazil', 'level:junior', 'work:remote'],
      descricao: expect.stringMatching(/^Responsibilities\n[^]*Remote in Brazil\.$/) as string,
      resumida: true,
      publicadaEm: new Date('2026-12-09T12:00:00Z'),
    });
    // Sem data no texto, vale a da issue.
    expect(vagas.find((v) => v.idExterno === '302')).toMatchObject({
      niveis: ['estagio'],
      publicadaEm: new Date('2026-12-11T12:00:00Z'),
    });
    // Só o GitHub é consultado, nunca o site da vaga.
    const enderecos = busca.mock.calls.map((chamada: unknown[]) => String(chamada[0]));
    expect(enderecos.every((e) => e.startsWith('https://api.github.com/repos/velrino/jobs/'))).toBe(true);
  });

  it.each([
    ['nenhuma vaga', []],
    ['vagas sem as seções esperadas', [{ ...amostra('velrino')[0], body_html: '<p>Outro formato</p>' }]],
  ])('falha com %s, em vez de parecer que tudo encerrou', async (_nome, resposta) => {
    responder(resposta, resposta, resposta);
    await expect(fonteVelrino.buscar()).rejects.toMatchObject({ tipo: 'formato' });
  });
});

describe('separarTitulo', () => {
  it.each([
    ['[Remoto] Dev java junior - Exemplo', 'Dev java junior - Exemplo', null, null],
    ['[Recife - Híbrido] AI Engineer Jr. na robolab', 'AI Engineer Jr.', 'robolab', 'Recife'],
    ['[Híbrido em SP] Dev Python na Exemplo 🧡', 'Dev Python', 'Exemplo', 'SP'],
    ['[Home Office - Tempo Determinado/5 meses] Dev - ABC', 'Dev - ABC', null, null],
    ['[Campinas] Programa Trainee @Exemplo', 'Programa Trainee', 'Exemplo', 'Campinas'],
    ['Estágio na área de dados', 'Estágio na área de dados', null, null],
  ])('%s', (original, titulo, empresa, local) => {
    expect(separarTitulo(original)).toEqual({ titulo, empresa, local });
  });
});
