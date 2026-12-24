import { describe, expect, it } from 'vitest';
import { diaLocal, escolherTop, ordenarParaTop } from './top';

const vaga = (id: number, grupo: string, fonte = 'a') => ({ id, grupo, fonte });

describe('escolherTop', () => {
  it('pega na ordem recebida, no máximo uma por empresa', () => {
    const escolhidas = escolherTop([vaga(1, 'x'), vaga(2, 'x'), vaga(3, 'y')], [], 10);
    expect(escolhidas.map((v) => v.id)).toEqual([1, 3]);
  });

  it('no máximo 4 da mesma fonte, e a próxima de outra fonte entra no lugar', () => {
    const candidatas = [1, 2, 3, 4, 5].map((id) => vaga(id, `e${id}`, 'github')).concat(vaga(6, 'e6', 'indeed'));
    expect(escolherTop(candidatas, [], 10).map((v) => v.id)).toEqual([1, 2, 3, 4, 6]);
  });

  it('para quando completa o pedido e não completa com o que não passa nos limites', () => {
    const candidatas = Array.from({ length: 20 }, (_, i) => vaga(i, `e${i}`, `f${i % 5}`));
    expect(escolherTop(candidatas, [], 10)).toHaveLength(10);
    expect(escolherTop([vaga(1, 'x'), vaga(2, 'x')], [], 10)).toHaveLength(1);
  });

  it('as já escolhidas contam para os limites de empresa e de fonte', () => {
    const ja = [vaga(1, 'x', 'github'), vaga(2, 'y', 'github'), vaga(3, 'z', 'github'), vaga(4, 'w', 'github')];
    const escolhidas = escolherTop([vaga(5, 'x', 'indeed'), vaga(6, 'k', 'github'), vaga(7, 'k', 'indeed')], ja, 1);
    expect(escolhidas.map((v) => v.id)).toEqual([7]);
  });

  it('no máximo 3 de pleno possível por dia, contando as já escolhidas', () => {
    const pleno = (id: number) => ({ ...vaga(id, `e${id}`, `f${id}`), plenoPossivel: true });
    const candidatas = [pleno(1), pleno(2), pleno(3), pleno(4), vaga(5, 'e5', 'f5')];
    expect(escolherTop(candidatas, [], 10).map((v) => v.id)).toEqual([1, 2, 3, 5]);
    expect(escolherTop([pleno(4), vaga(5, 'e5', 'f5')], [pleno(1), pleno(2), pleno(3)], 10).map((v) => v.id)).toEqual([5]);
  });
});

describe('diaLocal', () => {
  it('usa o dia do relógio local', () => {
    expect(diaLocal(new Date(2026, 11, 21, 23, 59))).toBe('2026-12-21');
    expect(diaLocal(new Date(2026, 0, 2, 0, 1))).toBe('2026-01-02');
  });
});

describe('ordenarParaTop', () => {
  const v = (id: number, nota: number, pais: string | null, data: string, afirmativa = false) => ({
    id,
    nota,
    pais,
    data,
    afirmativaParaVoce: afirmativa ? 'Afirmativa' : null,
  });
  const vagas = [v(1, 80, 'Portugal', '2026-12-20'), v(2, 80, 'Brasil', '2026-12-10'), v(3, 90, null, '2026-12-01'), v(4, 70, null, '2026-12-01', true)];

  it('afirmativa antes, depois a nota; com priorizarBrasil, a mesma nota no Brasil antes da mais nova', () => {
    expect(ordenarParaTop(vagas, { priorizarBrasil: true }).map((x) => x.id)).toEqual([4, 3, 2, 1]);
    expect(ordenarParaTop(vagas, { priorizarBrasil: false }).map((x) => x.id)).toEqual([4, 3, 1, 2]);
  });

  it('não muda a lista recebida', () => {
    ordenarParaTop(vagas, { priorizarBrasil: true });
    expect(vagas.map((x) => x.id)).toEqual([1, 2, 3, 4]);
  });
});
