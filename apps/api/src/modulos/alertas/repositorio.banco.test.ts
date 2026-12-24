import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AlertaLido } from '../../fontes/alertas';
import type { VagaColetada } from '../../fontes/fonte';
import { criarPrisma } from '../../infra/prisma';
import { urlBancoDeTeste } from '../../testes/url-banco';
import { criarRepositorioVagas } from '../vagas/repositorio';
import { criarRepositorioAlertas } from './repositorio';

const prisma = criarPrisma(urlBancoDeTeste());
const repositorio = criarRepositorioAlertas(prisma);
const AGORA = new Date();

const vaga = (dados: Partial<VagaColetada> = {}): VagaColetada => ({
  idExterno: 'a1',
  url: 'https://rastreio.exemplo.test/vaga/1',
  urlCandidatura: null,
  titulo: 'Desenvolvedora Front-end Júnior',
  empresa: 'Loja Exemplo',
  local: 'Recife, PE',
  modelo: null,
  niveis: ['junior'],
  tags: [],
  descricao: 'Conhecimento em React.',
  resumida: true,
  publicadaEm: AGORA,
  ...dados,
});

const alerta = (vagas: VagaColetada[] | null, fonte: string | null = 'indeed'): AlertaLido => ({
  fonte,
  remetente: 'jobalert.indeed.com',
  assunto: 'Vagas novas',
  recebidoEm: AGORA,
  vagas,
});

beforeEach(async () => {
  await prisma.emailLido.deleteMany();
  await prisma.candidatura.deleteMany();
  await prisma.vaga.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe('gravar alerta', () => {
  it('grava as vagas, marca o e-mail como lido e não duplica a vaga no alerta seguinte', async () => {
    expect(await repositorio.gravar('m1', alerta([vaga()]), AGORA)).toEqual({ novas: 1, atualizadas: 0, semMudanca: 0 });
    expect(await repositorio.gravar('m2', alerta([vaga({ url: 'https://rastreio.exemplo.test/outro' })]), AGORA)).toEqual({
      novas: 0,
      atualizadas: 1,
      semMudanca: 0,
    });
    expect(await prisma.vaga.count()).toBe(1);
    expect(await repositorio.idsJaLidos(['m1', 'm2', 'm3'])).toEqual(new Set(['m1', 'm2']));
  });

  it('a mesma vaga vinda de outra fonte vira uma origem, sem vaga nova', async () => {
    await criarRepositorioVagas(prisma).gravarColetadas('frontendbr', { vagas: [vaga({ idExterno: '99', url: 'https://exemplo.test/issue/99', resumida: false })], completa: false });
    expect(await repositorio.gravar('m1', alerta([vaga({ titulo: 'Desenvolvedora front end júnior', empresa: 'Loja Exemplo Ltda.' })]), AGORA)).toEqual({
      novas: 0,
      atualizadas: 0,
      semMudanca: 1,
    });
    const [unica] = await prisma.vaga.findMany({ include: { origens: true } });
    expect(await prisma.vaga.count()).toBe(1);
    expect(unica?.fonte).toBe('frontendbr');
    expect(unica?.origens).toMatchObject([{ fonte: 'indeed', url: 'https://rastreio.exemplo.test/vaga/1' }]);
  });

  it('não desfaz uma vaga pulada nem reabre a decisão', async () => {
    await repositorio.gravar('m1', alerta([vaga()]), AGORA);
    await prisma.vaga.updateMany({ data: { situacao: 'pulada', motivoPulo: 'Presencial' } });
    await repositorio.gravar('m2', alerta([vaga({ descricao: 'Texto novo.' })]), AGORA);
    expect(await prisma.vaga.findFirst()).toMatchObject({ situacao: 'pulada', motivoPulo: 'Presencial', descricao: 'Texto novo.' });
  });

  it('não grava vaga nova publicada há mais de 90 dias', async () => {
    const antiga = new Date(AGORA.getTime() - 120 * 86_400_000);
    expect(await repositorio.gravar('m1', alerta([vaga({ publicadaEm: antiga })]), AGORA)).toEqual({ novas: 0, atualizadas: 0, semMudanca: 0 });
    expect(await prisma.vaga.count()).toBe(0);
  });

  it('formato desconhecido: guarda o e-mail como não reconhecido, sem vaga', async () => {
    await repositorio.gravar('m1', alerta(null), AGORA);
    expect(await prisma.vaga.count()).toBe(0);
    expect(await repositorio.naoReconhecidos(10)).toEqual([{ fonte: 'indeed', remetente: 'jobalert.indeed.com', assunto: 'Vagas novas', recebidoEm: AGORA }]);
    expect(await repositorio.quantosLidos()).toBe(1);
  });

  it('se gravar o e-mail falhar, as vagas daquele e-mail também não ficam', async () => {
    await repositorio.gravar('m1', alerta([]), AGORA);
    await expect(repositorio.gravar('m1', alerta([vaga({ idExterno: 'b2', titulo: 'Outra vaga' })]), AGORA)).rejects.toThrow();
    expect(await prisma.vaga.count()).toBe(0);
  });
});

describe('reler alerta já lido', () => {
  it('grava as vagas que faltavam e atualiza o registro do e-mail, sem apagar a vaga lida errado', async () => {
    const errada = vaga({ idExterno: 'errada', titulo: 'São Paulo, SP', empresa: 'Esta empresa está contratando' });
    await repositorio.gravar('g1', alerta([errada], 'linkedin'));
    const certa = vaga({ idExterno: 'certa', titulo: 'Desenvolvedor Full Stack Júnior', empresa: 'Empresa Fictícia' });

    expect(await repositorio.lidosDaFonte('linkedin', new Date(AGORA.getTime() - 86_400_000))).toEqual(['g1']);
    expect(await repositorio.lidosDaFonte('indeed', new Date(0))).toEqual([]);
    expect(await repositorio.regravar('g1', alerta([certa, vaga({ idExterno: 'outra', titulo: 'Dev Node Jr', empresa: 'Outra Fictícia' })], 'linkedin'))).toMatchObject({ novas: 2 });

    expect(await prisma.emailLido.findUniqueOrThrow({ where: { gmailId: 'g1' } })).toMatchObject({ reconhecido: true, vagas: 2 });
    expect((await prisma.vaga.findMany({ orderBy: { id: 'asc' } })).map((v) => v.titulo)).toEqual(['São Paulo, SP', 'Desenvolvedor Full Stack Júnior', 'Dev Node Jr']);
    expect(await prisma.emailLido.count()).toBe(1);
  });
});
