import { expect, it, vi } from 'vitest';
import type { VagaColetada } from '../../fontes/fonte';
import { criarServicoVagas } from './servico';

const nova = {
  url: 'https://br.linkedin.com/jobs/view/dev-junior-na-exemplo-123?trk=abc',
  titulo: 'Dev Júnior (Remoto)',
  descricao: 'Usamos List<String>\u0000 e React',
};

function repositorioFalso() {
  return {
    buscarPorUrl: vi.fn(() => Promise.resolve(null)),
    criar: vi.fn((fonte: string, vaga: VagaColetada) =>
      Promise.resolve({
        ...vaga,
        id: 1,
        fonte,
        situacao: 'nova' as const,
        vistaEm: new Date(0),
        criadaEm: new Date(0),
        nota: null,
        motivos: [],
        avisos: [],
        salario: null,
        pais: null,
        descarte: null,
      }),
    ),
  };
}

const avaliar = () => Promise.resolve(0);

it('limpa o link e o texto sem perder trechos como List<String>', async () => {
  const vaga = await criarServicoVagas(repositorioFalso(), avaliar).adicionar(nova);
  expect(vaga).toMatchObject({
    fonte: 'manual',
    url: 'https://www.linkedin.com/jobs/view/123',
    empresa: null,
    modelo: 'remoto',
    niveis: ['junior'],
    descricao: 'Usamos List<String> e React',
  });
});

it('responde 409 quando outra gravação chega primeiro', async () => {
  const repositorio = { ...repositorioFalso(), criar: () => Promise.resolve(null) };
  await expect(criarServicoVagas(repositorio, avaliar).adicionar(nova)).rejects.toMatchObject({ status: 409 });
});
