import type { Empresa, ListaCandidaturas, ResumoCandidatura, Vaga } from '@radar/contratos';
import { describe, expect, it, vi } from 'vitest';
import type { ArquivoEmpresas } from './arquivo';
import { criarServicoEmpresas, empresaDaVaga, ondePublicaPeloLink } from './servico';

const vazia = (): ArquivoEmpresas => ({ ler: () => Promise.resolve([]), acrescentar: () => Promise.reject(new Error('não usar')) });
const semCandidaturas = { listar: () => Promise.resolve({ itens: [], totais: {}, paraCobrar: 0 } as unknown as ListaCandidaturas) };

const vaga = {
  id: 7,
  titulo: 'Desenvolvedora Front-end Júnior',
  empresa: 'Acme Fictícia',
  local: 'Joinville, SC',
  modelo: 'hibrido',
  urlCandidatura: 'https://acmeficticia.gupy.io/jobs/123?origem=radar',
} as Vaga;

describe('ondePublicaPeloLink', () => {
  it.each([
    ['https://acmeficticia.gupy.io/jobs/123', 'Gupy', 'https://acmeficticia.gupy.io/'],
    ['https://acme.inhire.app/vagas/abc', 'InHire', 'https://acme.inhire.app/'],
    ['https://job-boards.greenhouse.io/acme/jobs/987', 'Greenhouse', 'https://job-boards.greenhouse.io/acme'],
    ['https://jobs.lever.co/acme/uuid/apply', 'Lever', 'https://jobs.lever.co/acme'],
    ['https://jobs.ashbyhq.com/acme/uuid', 'Ashby', 'https://jobs.ashbyhq.com/acme'],
    ['https://acme.example/vagas/1', 'A conferir', 'https://acme.example/vagas/1'],
  ])('%s', (link, ondePublica, pagina) => {
    expect(ondePublicaPeloLink(link)).toEqual({ ondePublica, link: pagina });
  });

  it.each([null, 'não é link', 'javascript:alert(1)'])('sem link aproveitável: %s', (link) => {
    expect(ondePublicaPeloLink(link)).toEqual({ ondePublica: 'A conferir' });
  });
});

describe('empresaDaVaga', () => {
  it('usa empresa, local e a página de vagas da Gupy', () => {
    expect(empresaDaVaga(vaga)).toEqual({
      cidade: 'Joinville, SC',
      empresa: 'Acme Fictícia',
      ondePublica: 'Gupy',
      link: 'https://acmeficticia.gupy.io/',
      observacao: 'Acompanhada a partir da vaga "Desenvolvedora Front-end Júnior".',
    });
  });

  it('vaga remota sem local e sem link fica sem link', () => {
    const empresa = empresaDaVaga({ ...vaga, local: null, modelo: 'remoto', urlCandidatura: null });
    expect(empresa).toMatchObject({ cidade: 'Remoto', ondePublica: 'A conferir' });
    expect(empresa).not.toHaveProperty('link');
  });

  it('recusa vaga sem empresa', () => {
    expect(() => empresaDaVaga({ ...vaga, empresa: '  ' })).toThrow(expect.objectContaining({ status: 400, codigo: 'VAGA_SEM_EMPRESA' }) as Error);
  });
});

describe('listar com candidaturas', () => {
  const lista: Empresa[] = [
    { cidade: 'Joinville', empresa: 'Acme Fictícia', ondePublica: 'Gupy' },
    { cidade: 'Joinville', empresa: 'Beta Exemplo', ondePublica: 'Gupy' },
  ];
  const candidatura = (empresa: string | null, autorizadaEm: string, enviadaEm: string | null = null) =>
    ({ empresa, autorizadaEm, enviadaEm }) as ResumoCandidatura;
  const arquivo: ArquivoEmpresas = { ler: () => Promise.resolve(lista), acrescentar: () => Promise.reject(new Error('não usar')) };

  it('conta pelo nome sem acento e sem maiúscula e pega a data mais recente de envio', async () => {
    const itens = [
      candidatura('ACME FICTICIA', '2026-11-01T12:00:00.000Z', '2026-11-03T12:00:00.000Z'),
      candidatura('Acme Fictícia', '2026-12-10T12:00:00.000Z'),
      candidatura('Outra', '2026-12-15T12:00:00.000Z'),
      candidatura(null, '2026-12-16T12:00:00.000Z'),
    ];
    const servico = criarServicoEmpresas({ curada: arquivo, acompanhadas: vazia() }, { detalhar: () => Promise.resolve(vaga) }, {
      listar: () => Promise.resolve({ itens, totais: {}, paraCobrar: 0 } as unknown as ListaCandidaturas),
    });
    expect((await servico.listar()).map((e) => [e.empresa, e.candidaturas, e.ultimaCandidatura])).toEqual([
      ['Acme Fictícia', 2, '2026-12-10T12:00:00.000Z'],
      ['Beta Exemplo', 0, null],
    ]);
  });
});

describe('lista curada e lista acompanhada pelo botão', () => {
  const curada: Empresa[] = [{ cidade: 'Joinville', empresa: 'Acme Fictícia', ondePublica: 'Gupy', link: 'https://acme.gupy.io/' }];
  const acompanhadas = (lista: Empresa[]) => {
    const acrescentar = vi.fn<ArquivoEmpresas['acrescentar']>((empresa) => Promise.resolve({ empresa, nova: true }));
    return { ler: () => Promise.resolve(lista), acrescentar };
  };

  it('mostra as duas, a curada primeiro, e a empresa repetida só uma vez, com os dados da curada', async () => {
    const minhas = acompanhadas([
      { cidade: 'Outra', empresa: 'ACME FICTICIA', ondePublica: 'A conferir' },
      { cidade: 'Recife, PE', empresa: 'Beta Exemplo', ondePublica: 'A conferir' },
    ]);
    const servico = criarServicoEmpresas({ curada: { ler: () => Promise.resolve(curada) }, acompanhadas: minhas }, { detalhar: () => Promise.resolve(vaga) }, semCandidaturas);
    expect((await servico.listar()).map((e) => [e.empresa, e.ondePublica])).toEqual([
      ['Acme Fictícia', 'Gupy'],
      ['Beta Exemplo', 'A conferir'],
    ]);
  });

  it('empresa da lista curada não é gravada de novo em dados/', async () => {
    const minhas = acompanhadas([]);
    const servico = criarServicoEmpresas({ curada: { ler: () => Promise.resolve(curada) }, acompanhadas: minhas }, { detalhar: () => Promise.resolve({ ...vaga, empresa: 'acme ficticia' }) }, semCandidaturas);
    expect(await servico.acompanhar(7)).toEqual({ empresa: curada[0], nova: false });
    expect(minhas.acrescentar).not.toHaveBeenCalled();
  });

  it('empresa nova vai para a lista acompanhada', async () => {
    const minhas = acompanhadas([]);
    const servico = criarServicoEmpresas({ curada: { ler: () => Promise.resolve([]) }, acompanhadas: minhas }, { detalhar: () => Promise.resolve(vaga) }, semCandidaturas);
    expect((await servico.acompanhar(7)).nova).toBe(true);
    expect(minhas.acrescentar).toHaveBeenCalledWith(expect.objectContaining({ empresa: 'Acme Fictícia' }));
  });
});
