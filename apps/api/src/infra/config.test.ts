import { describe, expect, it } from 'vitest';
import { lerConfig } from './config';

describe('lerConfig', () => {
  it('usa a porta 3333 quando ela não é informada', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url })).toEqual({ urlBanco: url, porta: 3333, portaSite: 5173, contaGmail: null, coletaAutomatica: true });
  });

  it('aceita outras portas para a API e o site', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5433/demo';
    expect(lerConfig({ DATABASE_URL: url, PORTA_API: '3400', PORTA_SITE: '5180' })).toMatchObject({ porta: 3400, portaSite: 5180 });
  });

  it('lê a conta do Gmail e trata vazio como não informado', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, GMAIL_CONTA: 'ana.alertas@example.com' }).contaGmail).toBe('ana.alertas@example.com');
    expect(lerConfig({ DATABASE_URL: url, GMAIL_CONTA: '' }).contaGmail).toBeNull();
    expect(() => lerConfig({ DATABASE_URL: url, GMAIL_CONTA: 'sem-arroba' })).toThrow(/GMAIL_CONTA/);
  });

  it('coleta automática ligada, a menos que COLETA_AUTOMATICA seja nao', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: '' }).coletaAutomatica).toBe(true);
    expect(lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: 'nao' }).coletaAutomatica).toBe(false);
    expect(() => lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: 'talvez' })).toThrow(/COLETA_AUTOMATICA/);
  });

  it('diz qual variável falta', () => {
    expect(() => lerConfig({})).toThrow(/DATABASE_URL/);
  });

  it('não mostra o valor inválido, que pode conter a senha', () => {
    let mensagem = '';
    try {
      lerConfig({ DATABASE_URL: 'mysql://ana:segredo@host/db' });
    } catch (erro) {
      mensagem = String(erro);
    }
    expect(mensagem).toContain('DATABASE_URL');
    expect(mensagem).not.toContain('segredo');
  });
});
