import { esquemaFiltroVagas } from '@radar/contratos';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarRepositorioTop } from '../modulos/top/repositorio';
import { criarRepositorioVagas } from '../modulos/vagas/repositorio';
import { urlBancoDeTeste } from '../testes/url-banco';
import { criarPrisma } from './prisma';

// Arquivo próprio: o pg avisa só na primeira vez em cada processo, então o ouvinte precisa existir antes de
// qualquer consulta. Consultas simultâneas na mesma conexão deixam de funcionar no pg 9.
const avisos: string[] = [];
const ouvir = (aviso: Error) => avisos.push(aviso.message);
process.on('warning', ouvir);

const prisma = criarPrisma(urlBancoDeTeste());
const agora = new Date();

async function semConsultasSimultaneas() {
  // O aviso sai no ciclo seguinte de eventos.
  await new Promise((pronto) => setImmediate(pronto));
  expect(avisos.filter((texto) => texto.includes('already executing a query'))).toEqual([]);
}

beforeEach(async () => {
  await prisma.topDoDia.deleteMany();
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
  for (let i = 1; i <= 3; i++) {
    const vaga = await prisma.vaga.create({
      data: { fonte: 'teste', idExterno: String(i), url: `https://exemplo.test/${i}`, titulo: `Vaga ${i}`, descricao: 'Texto.', nota: 90 - i, grupo: `empresa ${i}`, data: agora },
    });
    await prisma.origemVaga.create({ data: { vagaId: vaga.id, fonte: 'indeed', url: `https://exemplo.test/o${i}`, vistaEm: agora } });
  }
});
afterAll(async () => {
  process.off('warning', ouvir);
  await prisma.topDoDia.deleteMany();
  await prisma.vaga.deleteMany();
  await prisma.$disconnect();
});

describe('uma consulta por vez em cada conexão', () => {
  it('no Top do dia, ao escolher e ao ler a lista gravada', async () => {
    const repositorio = criarRepositorioTop(prisma);
    expect(await repositorio.doDia('2026-12-21', agora)).toHaveLength(3);
    expect((await repositorio.doDia('2026-12-21', agora)).map((v) => v.origens.length)).toEqual([1, 1, 1]);
    await semConsultasSimultaneas();
  });

  it('na lista da fila', async () => {
    const pagina = await criarRepositorioVagas(prisma).listar(esquemaFiltroVagas.parse({}));
    expect(pagina.itens).toHaveLength(3);
    await semConsultasSimultaneas();
  });
});
