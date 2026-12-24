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

describe('Me avisar e vagas em destaque', () => {
  const AGORA = new Date('2026-12-24T12:00:00.000Z');
  const curada: Empresa[] = [
    { cidade: 'Cidade Fictícia', empresa: 'Papelaria Fictícia', ondePublica: 'Gupy', soTecnologia: true, meAvisar: true },
    { cidade: 'Cidade Fictícia', empresa: 'Beta Exemplo', ondePublica: 'Gupy' },
  ];
  const aberta = (id: number, empresa: string, titulo: string, criadaEm: string) => ({
    id,
    empresa,
    titulo,
    descricao: 'Descrição fictícia.',
    nota: 40,
    vistaEm: criadaEm,
    criadaEm,
  });
  const abertas = [
    aberta(3, 'Papelaria Fictícia', 'Analista de TI', '2026-12-23T12:00:00.000Z'),
    aberta(2, 'Papelaria Fictícia', 'Desenvolvedor Júnior', '2026-12-01T12:00:00.000Z'),
    aberta(1, 'Beta Exemplo', 'Desenvolvedora React', '2026-12-23T12:00:00.000Z'),
  ];
  function montar(escolhidos: Record<string, boolean> = {}) {
    const gravar = vi.fn(() => Promise.resolve());
    const servico = criarServicoEmpresas(
      { curada: { ler: () => Promise.resolve(curada) }, acompanhadas: vazia() },
      { detalhar: () => Promise.resolve(vaga) },
      semCandidaturas,
      { abertas: () => Promise.resolve(abertas) },
      { ler: () => Promise.resolve(escolhidos), gravar },
      () => AGORA,
    );
    return { servico, gravar };
  }

  it('começa com o meAvisar do empresas.json e destaca só a vaga de tecnologia dos últimos dias', async () => {
    const lista = await montar().servico.listar();
    expect(lista.map((e) => [e.empresa, e.meAvisar, e.vagas.map((v) => [v.id, v.destaque])])).toEqual([
      ['Papelaria Fictícia', true, [[3, true], [2, false]]],
      ['Beta Exemplo', false, [[1, false]]],
    ]);
  });

  it('a escolha guardada vale mais que o empresas.json', async () => {
    const lista = await montar({ 'papelaria ficticia': false, 'beta exemplo': true }).servico.listar();
    expect(lista.map((e) => [e.meAvisar, e.vagas.some((v) => v.destaque)])).toEqual([
      [false, false],
      [true, true],
    ]);
  });

  it('avisar grava pela chave do nome e recusa empresa fora da lista', async () => {
    const { servico, gravar } = montar();
    expect(await servico.avisar('PAPELARIA FICTICIA', false)).toEqual({ empresa: 'Papelaria Fictícia', meAvisar: false });
    expect(gravar).toHaveBeenCalledWith('papelaria ficticia', false);
    await expect(servico.avisar('Desconhecida', true)).rejects.toMatchObject({ status: 404, codigo: 'EMPRESA_DESCONHECIDA' });
  });
});
