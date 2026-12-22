import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FonteDeVagas, VagaColetada } from '../../fontes/fonte';
import type { RepositorioVagas } from '../vagas/repositorio';
import { ErroFonte } from '../../infra/http';
import { avisoDeQueda, criarServicoColetas } from './servico';

const boa: FonteDeVagas = { id: 'boa', buscar: () => Promise.resolve({ vagas: [], completa: true }) };
const fora: FonteDeVagas = { id: 'fora', buscar: () => Promise.reject(new ErroFonte('5xx', 'Fonte com problemas.')) };

const vagas = { gravarColetadas: () => Promise.resolve({ novas: 2, atualizadas: 0, semMudanca: 0 }) };

function criar() {
  const registrar = vi.fn(() => Promise.resolve());
  const servico = criarServicoColetas(
    [fora, boa],
    vagas,
    { registrar, ultimas: () => Promise.resolve([]), recebidasAntes: () => Promise.resolve(null) },
    () => Promise.resolve(0),
  );
  return { servico, registrar };
}

afterEach(() => vi.restoreAllMocks());

it('uma fonte fora do ar não impede as outras', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { servico, registrar } = criar();
  expect(await servico.coletar()).toMatchObject([
    { fonte: 'fora', resultado: 'falha', erro: 'Fonte com problemas.' },
    { fonte: 'boa', resultado: 'sucesso', novas: 2 },
  ]);
  expect(registrar).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledOnce();
});

it('coleta só as fontes pedidas', async () => {
  expect(await criar().servico.coletar(['boa'])).toHaveLength(1);
});

it('recusa fonte desconhecida', async () => {
  await expect(criar().servico.coletar(['linkedin'])).rejects.toMatchObject({ status: 400 });
});

const modelo: VagaColetada = {
  idExterno: '0',
  url: 'https://exemplo.com/0',
  urlCandidatura: null,
  titulo: 'Dev Júnior',
  empresa: null,
  local: null,
  modelo: null,
  niveis: [],
  tags: [],
  descricao: 'Vaga.',
  resumida: false,
  publicadaEm: null,
};

it.each([
  [5, 50, true],
  [24, 50, true],
  [25, 50, false],
  [0, 10, true],
  [3, null, false],
  [0, 0, false],
])('%i vagas depois de %s: suspeita = %s', (recebidas, antes, suspeita) => {
  expect(avisoDeQueda(recebidas, antes) !== null).toBe(suspeita);
});

it('na coleta suspeita, avisa e não encerra; a próxima, comparada com ela, confirma', async () => {
  const historico: number[] = [50];
  const gravar = vi.fn<RepositorioVagas['gravarColetadas']>(() => Promise.resolve({ novas: 0, atualizadas: 0, semMudanca: 0 }));
  const cinco: FonteDeVagas = {
    id: 'cinco',
    buscar: () => Promise.resolve({ vagas: Array.from({ length: 5 }, (_, i) => ({ ...modelo, idExterno: String(i) })), completa: true }),
  };
  const coletas = {
    registrar: (novas: { recebidas: number | null }[]) => {
      for (const c of novas) if (c.recebidas !== null) historico.push(c.recebidas);
      return Promise.resolve();
    },
    ultimas: () => Promise.resolve([]),
    recebidasAntes: () => Promise.resolve(historico.at(-1) ?? null),
  };
  const servico = criarServicoColetas([cinco], { gravarColetadas: gravar }, coletas, () => Promise.resolve(0));

  const [primeira] = await servico.coletar();
  expect(primeira?.recebidas).toBe(5);
  expect(primeira?.aviso).toContain('Coleta suspeita: vieram 5 vagas, contra 50');
  expect(gravar).toHaveBeenLastCalledWith('cinco', expect.anything(), false);

  const [segunda] = await servico.coletar();
  expect(segunda).toMatchObject({ aviso: null });
  expect(gravar).toHaveBeenLastCalledWith('cinco', expect.anything(), true);
});

describe('leitura dos alertas por e-mail', () => {
  const doEmail = {
    fonte: 'email', iniciadaEm: new Date(0), terminadaEm: new Date(0), resultado: 'sucesso' as const,
    novas: 3, atualizadas: 0, semMudanca: 0, recebidas: 3, erro: null, aviso: null,
  };
  function comEmail(ler: () => Promise<typeof doEmail | null>) {
    const registrar = vi.fn(() => Promise.resolve());
    const servico = criarServicoColetas(
      [boa],
      vagas,
      { registrar, ultimas: () => Promise.resolve([]), recebidasAntes: () => Promise.resolve(null) },
      () => Promise.resolve(0),
      [{ id: 'email', ler }],
    );
    return { servico, registrar };
  }

  it('entra junto com as fontes quando nenhuma é pedida, ou quando email é pedido', async () => {
    expect((await comEmail(() => Promise.resolve(doEmail)).servico.coletar()).map((c) => c.fonte)).toEqual(['boa', 'email']);
    expect((await comEmail(() => Promise.resolve(doEmail)).servico.coletar(['email'])).map((c) => c.fonte)).toEqual(['email']);
    const ler = vi.fn(() => Promise.resolve(doEmail));
    expect((await comEmail(ler).servico.coletar(['boa'])).map((c) => c.fonte)).toEqual(['boa']);
    expect(ler).not.toHaveBeenCalled();
  });

  it('com o Gmail desconectado, não registra nada para o e-mail', async () => {
    const { servico, registrar } = comEmail(() => Promise.resolve(null));
    expect((await servico.coletar()).map((c) => c.fonte)).toEqual(['boa']);
    expect(registrar).toHaveBeenCalledWith([expect.objectContaining({ fonte: 'boa' })]);
  });

  it('sem o leitor, email é fonte desconhecida', async () => {
    await expect(criar().servico.coletar(['email'])).rejects.toMatchObject({ codigo: 'FONTE_DESCONHECIDA' });
  });
});
