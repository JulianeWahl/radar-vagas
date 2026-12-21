import { expect, it } from 'vitest';
import { tempoDesde } from './rotulos';

it.each([
  [new Date(2026, 11, 21, 8), 'hoje'],
  [new Date(2026, 11, 20, 23, 59), 'ontem'],
  [new Date(2026, 11, 9), 'há 12 dias'],
])('tempoDesde %s', (data, esperado) => {
  expect(tempoDesde(data.toISOString(), new Date(2026, 11, 21, 0, 5))).toBe(esperado);
});
