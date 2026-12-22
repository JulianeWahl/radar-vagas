import type { Coleta } from '@radar/contratos';
import { describe, expect, it, vi } from 'vitest';
import { criarColetaAutomatica } from './automatica';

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

function montar(ultimas: Coleta[], coletar: () => Promise<Coleta[]> = () => Promise.resolve([])) {
  const chamadas = { coletar: vi.fn(coletar) };
  const automatica = criarColetaAutomatica({ ultimas: () => Promise.resolve(ultimas), coletar: chamadas.coletar }, () => AGORA);
  return { automatica, chamadas };
}

describe('coleta automática', () => {
  it('coleta quando nunca houve coleta', async () => {
    const { automatica, chamadas } = montar([]);
    expect(await automatica.verificar()).toBe('coletou');
    expect(chamadas.coletar).toHaveBeenCalledWith();
  });

  it('não coleta se a coleta mais recente, de qualquer fonte, tem menos de 6 horas', async () => {
    const { automatica, chamadas } = montar([coleta('frontendbr', '2026-12-21T12:00:00Z'), coleta('email', '2026-12-22T06:00:01Z')]);
    expect(await automatica.verificar()).toBe('recente');
    expect(chamadas.coletar).not.toHaveBeenCalled();
  });

  it('coleta quando a mais recente tem 6 horas ou mais', async () => {
    const { automatica, chamadas } = montar([coleta('frontendbr', '2026-12-22T06:00:00Z')]);
    expect(await automatica.verificar()).toBe('coletou');
    expect(chamadas.coletar).toHaveBeenCalledOnce();
  });

  it('não começa outra enquanto uma está rodando', async () => {
    let terminar = () => {};
    const { automatica, chamadas } = montar([], () => new Promise((pronto) => (terminar = () => pronto([]))));
    const primeira = automatica.verificar();
    await vi.waitFor(() => expect(chamadas.coletar).toHaveBeenCalledOnce());
    expect(await automatica.verificar()).toBe('ocupada');
    terminar();
    expect(await primeira).toBe('coletou');
  });

  it('erro inesperado vira "falhou" e fica no log, sem derrubar a API', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { automatica } = montar([], () => Promise.reject(new Error('banco fora')));
    expect(await automatica.verificar()).toBe('falhou');
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });
});
