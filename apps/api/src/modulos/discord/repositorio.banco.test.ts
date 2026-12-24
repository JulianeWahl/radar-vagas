import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { mensagemDoVaguinhas } from './exemplos';
import { criarRepositorioDiscord } from './repositorio';
import { vagasDaMensagemDoDiscord } from './vagas';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioDiscord(prisma);
const AGORA = new Date();
const CANAL = '1200000000000000000';
const ATIVIDADE = { mensagens30Dias: 12, ultimaMensagemEm: AGORA };
const vagas = (...links: string[]) => links.flatMap((link, i) => vagasDaMensagemDoDiscord(mensagemDoVaguinhas({ id: String(1330000000000000001n + BigInt(i)), titulo: `Desenvolvedora Front-end Júnior ${i + 1}`, linkDaVaga: link, timestamp: AGORA.toISOString() })));
const leitura = { canalId: CANAL, nome: 'vagas-junior', fonte: 'Discord · vagas-junior', atividade: ATIVIDADE };

beforeEach(async () => {
  await prisma.canalDiscord.deleteMany();
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('gravarLeitura do Discord', () => {
  it('cria o canal na primeira leitura e não repete a vaga postada de novo com outro rastreio', async () => {
    const primeira = await repositorio.gravarLeitura({ ...leitura, vagas: vagas('https://vagas.exemplo.test/jobs/1'), ultimaMensagemId: '1330000000000000001', mensagens: 3 }, AGORA);
    expect(primeira).toEqual({ novas: 1, atualizadas: 0, semMudanca: 0 });
    const repetida = await repositorio.gravarLeitura({ ...leitura, vagas: vagas('https://vagas.exemplo.test/jobs/1?utm_source=x'), ultimaMensagemId: '1330000000000000009', mensagens: 1 }, AGORA);
    expect(repetida).toMatchObject({ novas: 0 });
    expect(await prisma.vaga.count()).toBe(1);
    expect(await repositorio.ler(CANAL)).toMatchObject({ nome: 'vagas-junior', ultimaMensagemId: '1330000000000000009', mensagensLidas: 4, vagasEncontradas: 2, mensagens30Dias: 12 });
  });

  it('a releitura não soma de novo, não volta a última mensagem e conta só as vagas novas', async () => {
    await repositorio.gravarLeitura({ ...leitura, vagas: vagas('https://vagas.exemplo.test/jobs/1'), ultimaMensagemId: '1330000000000000009', mensagens: 3 }, AGORA);
    await repositorio.gravarLeitura(
      { ...leitura, vagas: vagas('https://vagas.exemplo.test/jobs/1', 'https://vagas.exemplo.test/jobs/2'), ultimaMensagemId: '1330000000000000002', mensagens: 40, releitura: true, atividade: { mensagens30Dias: 40, ultimaMensagemEm: null } },
      AGORA,
    );
    expect(await repositorio.ler(CANAL)).toMatchObject({ ultimaMensagemId: '1330000000000000009', mensagensLidas: 3, vagasEncontradas: 2, mensagens30Dias: 40 });
    expect(await prisma.vaga.count()).toBe(2);
  });
});
