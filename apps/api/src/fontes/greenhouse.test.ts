import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarFonteGreenhouse } from './greenhouse';

// Resposta fictícia, no formato da Job Board API do Greenhouse.
const RESPOSTA = {
  jobs: [
    {
      id: 7000001,
      title: 'Desenvolvedora Front-end Júnior',
      absolute_url: 'https://job-boards.greenhouse.io/exemplo/jobs/7000001',
      location: { name: 'São Paulo, Brazil (Remote)' },
      updated_at: '2026-12-20T10:00:00-03:00',
      first_published: '2026-12-18T09:00:00-03:00',
      content: '&lt;p&gt;Trabalho &lt;strong&gt;remoto&lt;/strong&gt; com React &amp;amp; TypeScript.&lt;/p&gt;',
      metadata: [],
    },
    {
      id: 7000002,
      title: 'Backend Engineer',
      absolute_url: 'https://job-boards.greenhouse.io/exemplo/jobs/7000002',
      location: null,
      updated_at: '2026-12-10T10:00:00-03:00',
    },
  ],
  meta: { total: 2 },
};

afterEach(() => vi.unstubAllGlobals());

describe('fonte do Greenhouse com resposta fictícia', () => {
  it('pede só a lista de vagas do quadro, com GET, e converte cada vaga', async () => {
    const busca = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => Promise.resolve(Response.json(RESPOSTA)));
    vi.stubGlobal('fetch', busca);
    const fonte = criarFonteGreenhouse('exemplo', 'Empresa Exemplo');
    const { vagas, completa } = await fonte.buscar();

    expect(fonte.id).toBe('greenhouse-exemplo');
    expect(busca).toHaveBeenCalledOnce();
    expect(busca.mock.calls[0]?.[0]).toBe('https://boards-api.greenhouse.io/v1/boards/exemplo/jobs?content=true');
    expect(busca.mock.calls[0]?.[1]?.method).toBeUndefined();
    expect(completa).toBe(true);
    expect(vagas[0]).toEqual({
      idExterno: '7000001',
      url: 'https://job-boards.greenhouse.io/exemplo/jobs/7000001',
      urlCandidatura: null,
      titulo: 'Desenvolvedora Front-end Júnior',
      empresa: 'Empresa Exemplo',
      local: 'São Paulo, Brazil (Remote)',
      modelo: 'remoto',
      niveis: ['junior'],
      tags: [],
      descricao: 'Trabalho remoto com React & TypeScript.',
      resumida: false,
      publicadaEm: new Date('2026-12-18T12:00:00Z'),
    });
    expect(vagas[1]).toMatchObject({ idExterno: '7000002', local: null, descricao: '', niveis: [], publicadaEm: new Date('2026-12-10T13:00:00Z') });
  });

  it('quadro sem vagas é uma busca completa e vazia; quadro inexistente vira erro de fonte', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({ jobs: [], meta: { total: 0 } }))));
    expect(await criarFonteGreenhouse('vazio', 'Vazia').buscar()).toEqual({ vagas: [], completa: true });
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"status":404,"error":"Job not found"}', { status: 404 }))));
    await expect(criarFonteGreenhouse('nao-existe', 'X').buscar()).rejects.toMatchObject({ tipo: '4xx' });
  });
});
