import type { Empresa, ListaCandidaturas, ResumoCandidatura, Vaga } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import type { ArquivoEmpresas } from './arquivo';
import { criarServicoEmpresas, empresaDaVaga, ondePublicaPeloLink } from './servico';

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
    const servico = criarServicoEmpresas(arquivo, { detalhar: () => Promise.resolve(vaga) }, {
      listar: () => Promise.resolve({ itens, totais: {}, paraCobrar: 0 } as unknown as ListaCandidaturas),
    });
    expect((await servico.listar()).map((e) => [e.empresa, e.candidaturas, e.ultimaCandidatura])).toEqual([
      ['Acme Fictícia', 2, '2026-12-10T12:00:00.000Z'],
      ['Beta Exemplo', 0, null],
    ]);
  });
});
