import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErroFonte } from '../infra/http';
import { fonteProgramaThor, lerRss, URL_DO_RSS } from './programathor';

const RSS = readFileSync(resolve(import.meta.dirname, 'amostras/programathor.rss'), 'utf8');
const AGORA = new Date('2026-12-20T12:00:00-03:00');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('RSS do ProgramaThor com dados fictícios', () => {
  it('converte as vagas recentes e tira o "Vaga:", as hashtags e o rastreio do link', () => {
    const vagas = lerRss(RSS, AGORA);
    expect(vagas.map((v) => v.idExterno)).toEqual(['90001', '90002']);
    expect(vagas[0]).toEqual({
      idExterno: '90001',
      url: 'https://programathor.com.br/jobs/90001-desenvolvedor-a-full-stack-junior',
      urlCandidatura: null,
      titulo: 'Desenvolvedor(a) Full Stack Júnior, React + Node',
      empresa: null,
      local: null,
      modelo: 'remoto',
      niveis: ['junior'],
      tags: ['Júnior', 'Full Stack'],
      descricao: 'A Exemplo Tech cria sistemas para clínicas & laboratórios.\n\nTrabalho 100% remoto.',
      resumida: true,
      publicadaEm: new Date('2026-12-18T13:00:00Z'),
    });
  });

  it('lê a hashtag de nível com acento e a descrição em CDATA', () => {
    const [, estagio] = lerRss(RSS, AGORA);
    expect(estagio).toMatchObject({
      titulo: 'Estágio em Desenvolvimento Front-End',
      niveis: ['estagio'],
      modelo: 'hibrido',
      descricao: 'A Loja Fictícia é um e-commerce de Curitiba. Modelo híbrido.',
    });
  });

  it('soma o nível da hashtag com o do título quando divergem', () => {
    const antiga = lerRss(RSS, new Date('2023-07-20T12:00:00Z')).find((v) => v.idExterno === '10003');
    expect(antiga).toMatchObject({ idExterno: '10003', niveis: ['pleno', 'senior'] });
  });

  it('recusa uma resposta que não é RSS', () => {
    expect(() => lerRss('<html><body>Manutenção</body></html>', AGORA)).toThrow(ErroFonte);
  });

  it('busca só o feed e nunca diz que a busca foi completa', async () => {
    vi.useFakeTimers({ now: AGORA, toFake: ['Date'] });
    const busca = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(new Response(RSS)));
    vi.stubGlobal('fetch', busca);
    const resultado = await fonteProgramaThor.buscar();
    expect(resultado.completa).toBe(false);
    expect(resultado.vagas).toHaveLength(2);
    expect(busca).toHaveBeenCalledOnce();
    expect(busca.mock.calls[0]?.[0]).toBe(URL_DO_RSS);
  });

  it('transforma o status de erro do site em erro de fonte', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))));
    await expect(fonteProgramaThor.buscar()).rejects.toMatchObject({ tipo: '5xx' });
  });
});
