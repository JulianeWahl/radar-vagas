import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarFonteGitHub, separarTitulo } from './github';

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

describe('fonte do GitHub com respostas salvas', () => {
  it('converte as vagas do frontendbr e ignora o aviso', async () => {
    responder(amostra('frontendbr'));
    const vagas = await criarFonteGitHub('frontendbr', 'frontendbr/vagas').buscar();
    expect(vagas).toHaveLength(2);
    expect(vagas[0]).toMatchObject({
      idExterno: '101',
      titulo: 'Full Cycle Developer (Júnior)',
      empresa: 'Exemplo Tech',
      local: 'Recife, Brasil',
      modelo: 'presencial',
      niveis: ['junior'],
    });
  });

  it('converte as vagas do backend-br e ignora as regras', async () => {
    responder(amostra('backend-br'));
    const vagas = await criarFonteGitHub('backend-br', 'backend-br/vagas').buscar();
    expect(vagas.map((v) => [v.idExterno, v.niveis])).toEqual([
      ['203', ['estagio']],
      ['202', ['junior']],
      ['201', ['junior', 'pleno']],
    ]);
    expect(vagas.every((v) => v.modelo === 'remoto' && !/<\/?(p|h\d|li|ul)\b/.test(v.descricao))).toBe(true);
  });

  it('ignora pull request', async () => {
    responder([{ ...amostra('backend-br')[0], pull_request: {} }]);
    expect(await criarFonteGitHub('x', 'x/vagas').buscar()).toEqual([]);
  });

  it('busca a página seguinte quando a atual vem cheia', async () => {
    const [vaga] = amostra('backend-br');
    const busca = responder(Array.from({ length: 50 }, (_, i) => ({ ...vaga, number: i })), [{ ...vaga, number: 99 }]);
    expect(await criarFonteGitHub('x', 'x/vagas').buscar()).toHaveLength(51);
    expect(busca).toHaveBeenCalledTimes(2);
  });
});

describe('separarTitulo', () => {
  it.each([
    ['[Remoto] Dev java junior - Exemplo', 'Dev java junior - Exemplo', null, null],
    ['[Recife - Híbrido] AI Engineer Jr. na robolab', 'AI Engineer Jr.', 'robolab', 'Recife'],
    ['[Híbrido em SP] Dev Python na Exemplo 🧡', 'Dev Python', 'Exemplo', 'SP'],
    ['[Home Office - Tempo Determinado/5 meses] Dev - ABC', 'Dev - ABC', null, null],
    ['Estágio na área de dados', 'Estágio na área de dados', null, null],
  ])('%s', (original, titulo, empresa, local) => {
    expect(separarTitulo(original)).toEqual({ titulo, empresa, local });
  });
});
