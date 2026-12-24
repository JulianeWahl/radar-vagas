import type { Coleta } from '@radar/contratos';
import { describe, expect, it, vi } from 'vitest';
import { criarColetaAutomatica, type GrupoDeColeta } from './automatica';

const AGORA = new Date('2026-12-22T12:00:00Z');
const coleta = (fonte: string, iniciadaEm: string): Coleta => ({
  fonte,
  iniciadaEm,
  terminadaEm: iniciadaEm,
  resultado: 'sucesso',
  novas: 0,
  atualizadas: 0,
  semMudanca: 0,
  recebidas: 0,
  erro: null,
  aviso: null,
});
const GRUPOS: GrupoDeColeta[] = [
  { nome: 'mensagens', ids: ['email', 'telegram'], minutos: 30 },
  { nome: 'sites', ids: ['frontendbr', 'programathor'], minutos: 180 },
];

function montar(ultimas: Coleta[], coletar: (ids?: string[]) => Promise<Coleta[]> = () => Promise.resolve([]), grupos = GRUPOS) {
  let agora = AGORA;
  const chamadas = { coletar: vi.fn(coletar) };
  const automatica = criarColetaAutomatica({ ultimas: () => Promise.resolve(ultimas), coletar: chamadas.coletar }, grupos, () => agora);
  return { automatica, chamadas, passar: (minutos: number) => (agora = new Date(agora.getTime() + minutos * 60_000)) };
}

describe('coleta automática', () => {
  it('coleta cada grupo com as próprias fontes quando nunca houve coleta', async () => {
    const { automatica, chamadas } = montar([], (ids) => Promise.resolve(ids?.map((id) => coleta(id, AGORA.toISOString())) ?? []));
    const resultado = await automatica.verificar();
    expect(resultado.map((r) => [r.grupo, r.resultado, r.coletas.length])).toEqual([
      ['mensagens', 'coletou', 2],
      ['sites', 'coletou', 2],
    ]);
    expect(chamadas.coletar.mock.calls).toEqual([[['email', 'telegram']], [['frontendbr', 'programathor']]]);
  });

  it('respeita o intervalo de cada grupo, contando as coletas pelo botão', async () => {
    const { automatica, chamadas } = montar([coleta('email', '2026-12-22T11:31:00Z'), coleta('frontendbr', '2026-12-22T09:00:00Z')]);
    expect((await automatica.verificar()).map((r) => r.resultado)).toEqual(['recente', 'coletou']);
    expect(chamadas.coletar).toHaveBeenCalledExactlyOnceWith(['frontendbr', 'programathor']);
  });

  it('um leitor que não grava coleta (desconectado) não é chamado de novo antes do intervalo', async () => {
    const { automatica, chamadas, passar } = montar([coleta('frontendbr', AGORA.toISOString())]);
    await automatica.verificar();
    passar(10);
    await automatica.verificar();
    expect(chamadas.coletar).toHaveBeenCalledOnce();
    passar(25);
    await automatica.verificar();
    expect(chamadas.coletar).toHaveBeenCalledTimes(2);
  });

  it('grupo sem fontes (Discord desligado, por exemplo) é ignorado', async () => {
    const { automatica, chamadas } = montar([], undefined, [{ nome: 'vazio', ids: [], minutos: 30 }]);
    expect(await automatica.verificar()).toEqual([]);
    expect(chamadas.coletar).not.toHaveBeenCalled();
  });

  it('não começa outra enquanto uma está rodando', async () => {
    let terminar = () => {};
    const { automatica, chamadas } = montar([], () => new Promise((pronto) => (terminar = () => pronto([]))), [GRUPOS[0]!]);
    const primeira = automatica.verificar();
    await vi.waitFor(() => expect(chamadas.coletar).toHaveBeenCalledOnce());
    expect((await automatica.verificar())[0]?.resultado).toBe('ocupada');
    terminar();
    expect((await primeira)[0]?.resultado).toBe('coletou');
  });

  it('erro inesperado vira "falhou" e fica no log, sem derrubar a API nem o outro grupo', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { automatica } = montar([], (ids) => (ids?.includes('email') ? Promise.reject(new Error('banco fora')) : Promise.resolve([])));
    expect((await automatica.verificar()).map((r) => r.resultado)).toEqual(['falhou', 'coletou']);
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });
});
