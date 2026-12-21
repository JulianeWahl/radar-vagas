import { describe, expect, it } from 'vitest';
import { lerConfig } from './config';

describe('lerConfig', () => {
  it('usa a porta 3333 quando ela não é informada', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url })).toEqual({ urlBanco: url, porta: 3333 });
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
