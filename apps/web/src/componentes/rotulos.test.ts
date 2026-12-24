import { expect, it } from 'vitest';
import { faixaDaNota, nomeDaFonte, tempoDesde } from './rotulos';

it.each([
  [new Date(2026, 11, 21, 8), 'hoje'],
  [new Date(2026, 11, 20, 23, 59), 'ontem'],
  [new Date(2026, 11, 9), 'há 12 dias'],
])('tempoDesde %s', (data, esperado) => {
  expect(tempoDesde(data.toISOString(), new Date(2026, 11, 21, 0, 5))).toBe(esperado);
});

it.each([
  [100, 'alta', 'ótima'],
  [80, 'alta', 'ótima'],
  [79, 'media', 'boa'],
  [60, 'media', 'boa'],
  [59, 'baixa', 'baixa'],
  [0, 'baixa', 'baixa'],
])('faixaDaNota %i', (nota, faixa, nome) => {
  expect(faixaDaNota(nota)).toEqual({ faixa, nome });
});

it.each([
  ['greenhouse-vtex', 'Greenhouse · VTEX'],
  ['greenhouse-gympass', 'Greenhouse · Wellhub'],
  ['greenhouse-outro', 'Greenhouse · outro'],
  ['react-brasil', 'GitHub · react-brasil/vagas'],
  ['discord', 'Discord'],
  ['desconhecida', 'desconhecida'],
])('nomeDaFonte %s', (fonte, nome) => {
  expect(nomeDaFonte(fonte)).toBe(nome);
});
