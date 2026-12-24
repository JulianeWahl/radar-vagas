import { describe, expect, it, vi } from 'vitest';
import { compararIds, criarClienteDiscord, idDoMomento, momentoDoId } from './cliente';

const TOKEN = `${'a'.repeat(24)}.${'b'.repeat(6)}.${'c'.repeat(38)}`;
const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
const mensagem = (id: string) => ({ id, timestamp: '2026-12-23T12:00:00+00:00', content: '' });

describe('cliente do Discord', () => {
  it('só faz GET, com o token no cabeçalho, e lê o canal', async () => {
    const buscar = vi.fn(() => Promise.resolve(resposta({ id: '10', name: 'vagas-junior', last_message_id: '99' })));
    expect(await criarClienteDiscord(TOKEN, buscar).canal('10')).toEqual({ id: '10', nome: 'vagas-junior', ultimaMensagemId: '99' });
    const [url, init] = buscar.mock.calls[0] as unknown as [string, { method: string; headers: Record<string, string> }];
    expect(url).toBe('https://discord.com/api/v10/channels/10');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe(`Bot ${TOKEN}`);
  });

  it('pagina as mensagens depois do id e devolve da mais antiga para a mais nova', async () => {
    const primeira = Array.from({ length: 100 }, (_, i) => mensagem(String(1100 - i)));
    const buscar = vi.fn().mockResolvedValueOnce(resposta(primeira)).mockResolvedValueOnce(resposta([mensagem('1102'), mensagem('1101')]));
    const lidas = await criarClienteDiscord(TOKEN, buscar).mensagens('10', '1000', 500);
    expect(lidas.map((m) => m.id).slice(0, 2)).toEqual(['1001', '1002']);
    expect(lidas.at(-1)?.id).toBe('1102');
    expect(lidas).toHaveLength(102);
    expect(buscar.mock.calls[1]?.[0]).toBe('https://discord.com/api/v10/channels/10/messages?after=1100&limit=100');
  });

  it('para no limite', async () => {
    const buscar = vi.fn(() => Promise.resolve(resposta(Array.from({ length: 100 }, (_, i) => mensagem(String(2000 + i))))));
    expect(await criarClienteDiscord(TOKEN, buscar).mensagens('10', '1', 150)).toHaveLength(150);
  });

  it.each([
    [401, /recusou o token/],
    [403, /não tem acesso ao canal/],
    [404, /não existe/],
  ])('erro %i vira explicação, sem o token', async (status, explicacao) => {
    const buscar = vi.fn(() => Promise.resolve(resposta({ message: 'x' }, status)));
    const erro = await criarClienteDiscord(TOKEN, buscar).canal('10').catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).toMatch(explicacao);
    expect(JSON.stringify(erro) + String(erro)).not.toContain(TOKEN);
  });

  it('converte data em id e id em data', () => {
    const momento = new Date('2026-12-16T12:00:00Z');
    expect(momentoDoId(idDoMomento(momento))).toEqual(momento);
    expect(compararIds('999', '1000')).toBe(-1);
    expect(compararIds('1330000000000000002', '1330000000000000001')).toBe(1);
  });
});
