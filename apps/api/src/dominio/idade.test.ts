import { expect, it } from 'vitest';
import { diasDesde, inicioDoDia } from './idade';

it('conta dias do calendário, não blocos de 24 horas', () => {
  const hoje = new Date(2026, 11, 21, 0, 30);
  expect(diasDesde(new Date(2026, 11, 20, 23, 50), hoje)).toBe(1);
  expect(diasDesde(new Date(2026, 8, 22, 12), hoje)).toBe(90);
  expect(diasDesde(new Date(2026, 11, 22), hoje)).toBe(0);
});

it('inicioDoDia volta à meia-noite', () => {
  expect(inicioDoDia(90, new Date(2026, 11, 21, 15))).toEqual(new Date(2026, 8, 22));
});
