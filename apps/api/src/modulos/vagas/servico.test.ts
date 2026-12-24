import { beforeEach, describe, expect, it } from 'vitest';
import type { RepositorioVagas, VagaLida } from './repositorio';
import { criarServicoVagas } from './servico';

const nova = {
  url: 'https://br.linkedin.com/jobs/view/dev-junior-na-exemplo-123?trk=abc',
  titulo: 'Dev Júnior (Remoto)',
  descricao: 'Usamos List<String>\u0000 e React',
};

let vagas: Map<number, VagaLida>;
let recusarGravacao: boolean;
let avaliacoes: number;

const repositorio: Omit<RepositorioVagas, 'gravarColetadas'> = {
  buscarPorId: (id) => Promise.resolve(vagas.get(id) ?? null),
  buscarPorUrl: (url) => Promise.resolve([...vagas.values()].find((v) => v.url === url) ?? null),
  listar: () => Promise.reject(new Error('não usado')),
  criar(fonte, vaga) {
    if (recusarGravacao) return Promise.resolve(null);
    const criada: VagaLida = {
      ...vaga,
      ...{ id: vagas.size + 1, fonte, situacao: 'nova', motivoPulo: null, vistaEm: new Date(0), criadaEm: new Date(0) },
      ...{ nota: null, motivos: [], avisos: [], descarte: null, afirmativaParaVoce: null, plenoPossivel: false, salario: null, pais: null },
      ...{ data: new Date(0), encerradaEm: null, grupo: '', repetidaDeId: null, repetidaDe: null, candidatura: null, origens: [] },
    };
    vagas.set(criada.id, criada);
    return Promise.resolve(criada);
  },
  editar(id, dados) {
    const editada = { ...vagas.get(id), ...dados } as VagaLida;
    vagas.set(id, editada);
    return Promise.resolve(editada);
  },
  mudarSituacao(id, de, para, motivoPulo) {
    const vaga = vagas.get(id);
    if (vaga?.situacao !== de) return Promise.resolve(false);
    vagas.set(id, { ...vaga, situacao: para, motivoPulo });
    return Promise.resolve(true);
  },
};
const servico = criarServicoVagas(repositorio, () => Promise.resolve(++avaliacoes));

beforeEach(() => {
  vagas = new Map();
  recusarGravacao = false;
  avaliacoes = 0;
});

describe('adicionar', () => {
  it('limpa o link e o texto sem perder trechos como List<String>', async () => {
    expect(await servico.adicionar(nova)).toMatchObject({
      fonte: 'manual',
      url: 'https://www.linkedin.com/jobs/view/123',
      empresa: null,
      modelo: 'remoto',
      niveis: ['junior'],
      descricao: 'Usamos List<String> e React',
    });
    expect(avaliacoes).toBe(1);
  });

  it('responde 409 para link repetido e quando outra gravação chega primeiro', async () => {
    await servico.adicionar(nova);
    await expect(servico.adicionar(nova)).rejects.toMatchObject({ status: 409 });
    recusarGravacao = true;
    await expect(servico.adicionar({ ...nova, url: 'https://exemplo.com' })).rejects.toMatchObject({ status: 409 });
  });
});

describe('editar', () => {
  it('muda só o que foi enviado, relê o nível e recalcula a nota', async () => {
    const { id } = await servico.adicionar({ ...nova, empresa: 'Exemplo' });
    const editada = await servico.editar(id, { titulo: 'Dev Pleno (Híbrido)' });
    expect(editada).toMatchObject({ titulo: 'Dev Pleno (Híbrido)', niveis: ['pleno'], modelo: 'hibrido', empresa: 'Exemplo' });
    expect(avaliacoes).toBe(2);
    expect((await servico.editar(id, { empresa: '' })).empresa).toBeNull();
  });

  it('recusa o link de outra vaga', async () => {
    await servico.adicionar(nova);
    const { id } = await servico.adicionar({ ...nova, url: 'https://exemplo.com/2' });
    await expect(servico.editar(id, { url: nova.url })).rejects.toMatchObject({ codigo: 'VAGA_REPETIDA' });
  });

  it('recusa vaga coletada e vaga inexistente', async () => {
    const { id } = await servico.adicionar(nova);
    vagas.set(id, { ...(vagas.get(id) as VagaLida), fonte: 'frontendbr' });
    await expect(servico.editar(id, { titulo: 'X' })).rejects.toMatchObject({ codigo: 'VAGA_NAO_EDITAVEL' });
    await expect(servico.editar(99, { titulo: 'X' })).rejects.toMatchObject({ status: 404 });
  });
});

describe('colar link', () => {
  async function semLink() {
    const { id } = await servico.adicionar(nova);
    vagas.set(id, { ...(vagas.get(id) as VagaLida), url: null, fonte: 'analisada' });
    return id;
  }

  it('cola o link normalizado numa vaga sem link', async () => {
    const id = await semLink();
    expect((await servico.colarLink(id, 'https://vagas.exemplo.test/jobs/7?utm_source=x')).url).toBe('https://vagas.exemplo.test/jobs/7');
  });

  it('recusa link de outra vaga e vaga que já tem link', async () => {
    const id = await semLink();
    const outra = await servico.adicionar({ ...nova, url: 'https://vagas.exemplo.test/jobs/8' });
    await expect(servico.colarLink(id, 'https://vagas.exemplo.test/jobs/8')).rejects.toMatchObject({ codigo: 'VAGA_REPETIDA' });
    await expect(servico.colarLink(outra.id, 'https://vagas.exemplo.test/jobs/9')).rejects.toMatchObject({ codigo: 'VAGA_JA_TEM_LINK' });
  });
});

describe('pular e desfazer', () => {
  it('guarda o motivo, e desfazer devolve a vaga à fila', async () => {
    const { id } = await servico.adicionar(nova);
    expect(await servico.pular(id, 'Salário baixo')).toMatchObject({ situacao: 'pulada', motivoPulo: 'Salário baixo' });
    await expect(servico.pular(id, 'De novo')).rejects.toMatchObject({ status: 409 });
    expect(await servico.desfazerPulo(id)).toMatchObject({ situacao: 'nova', motivoPulo: null });
    await expect(servico.desfazerPulo(id)).rejects.toMatchObject({ status: 409 });
  });

  it('responde 404 para vaga inexistente', async () => {
    await expect(servico.pular(99, 'x')).rejects.toMatchObject({ status: 404 });
  });
});
