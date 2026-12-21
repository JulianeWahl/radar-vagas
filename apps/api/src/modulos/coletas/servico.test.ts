import { afterEach, expect, it, vi } from 'vitest';
import type { FonteDeVagas } from '../../fontes/fonte';
import { ErroFonte } from '../../infra/http';
import { criarServicoColetas } from './servico';

const boa: FonteDeVagas = { id: 'boa', buscar: () => Promise.resolve({ vagas: [], completa: true }) };
const fora: FonteDeVagas = { id: 'fora', buscar: () => Promise.reject(new ErroFonte('5xx', 'Fonte com problemas.')) };

const vagas = { gravarColetadas: () => Promise.resolve({ novas: 2, atualizadas: 0, semMudanca: 0 }) };

function criar() {
  const registrar = vi.fn(() => Promise.resolve());
  const servico = criarServicoColetas([fora, boa], vagas, { registrar, ultimas: () => Promise.resolve([]) }, () => Promise.resolve(0));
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
