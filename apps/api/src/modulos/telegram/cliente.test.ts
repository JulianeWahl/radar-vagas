import { describe, expect, it } from 'vitest';
import { par } from './cliente';

describe('par', () => {
  it('aceita o id, o link t.me e o @nome', () => {
    expect(par('-1001234567890')).toBe(-1001234567890);
    expect(par('t.me/VagasFicticias')).toBe('VagasFicticias');
    expect(par('https://t.me/VagasFicticias/')).toBe('VagasFicticias');
    expect(par('https://t.me/s/vagas_demo')).toBe('vagas_demo');
    expect(par('@vagas_demo')).toBe('vagas_demo');
    expect(par('  vagas_demo  ')).toBe('vagas_demo');
  });

  it('recusa link de convite e endereço de mensagem', () => {
    expect(() => par('https://t.me/+AbCdEf123')).toThrow(/convite/);
    expect(() => par('https://t.me/joinchat/AbCdEf123')).toThrow(/convite/);
    expect(() => par('https://t.me/VagasFicticias/123')).toThrow(/convite/);
    expect(() => par('https://exemplo.test/grupo')).toThrow(/convite/);
  });
});
