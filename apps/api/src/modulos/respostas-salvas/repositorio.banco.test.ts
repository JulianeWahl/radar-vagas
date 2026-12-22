import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioRespostasSalvas } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioRespostasSalvas(prisma);

beforeEach(async () => {
  await prisma.respostaSalva.deleteMany();
});
afterAll(async () => {
  await prisma.respostaSalva.deleteMany();
  await prisma.$disconnect();
});

describe('respostas salvas', () => {
  it('a mesma pergunta salva de novo troca o texto, sem duplicar', async () => {
    await repositorio.salvar({ pergunta: 'Você tem CNH?', texto: 'Não.' });
    const segunda = await repositorio.salvar({ pergunta: 'Você tem CNH?', texto: 'Sim, categoria B.' });
    const lista = await repositorio.listar();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ id: segunda.id, texto: 'Sim, categoria B.' });
  });

  it('lista em ordem de pergunta', async () => {
    await repositorio.salvar({ pergunta: 'Pode viajar?', texto: 'Sim.' });
    await repositorio.salvar({ pergunta: 'Aceita PJ?', texto: 'Sim.' });
    expect((await repositorio.listar()).map((r) => r.pergunta)).toEqual(['Aceita PJ?', 'Pode viajar?']);
  });

  it('edita e apaga, e avisa quando a resposta não existe mais', async () => {
    const salva = await repositorio.salvar({ pergunta: 'Pode viajar?', texto: 'Sim.' });
    expect((await repositorio.editar(salva.id, 'Às vezes.'))?.texto).toBe('Às vezes.');
    expect(await repositorio.apagar(salva.id)).toBe(true);
    expect(await repositorio.apagar(salva.id)).toBe(false);
    expect(await repositorio.editar(salva.id, 'Nada.')).toBeNull();
  });
});
