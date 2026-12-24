import type { Coleta } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { coletasDepoisDe, descreverColeta, ordenarColetas, resumoDaColeta } from './resumoDaColeta';

const coleta = (fonte: string, mudar: Partial<Coleta> = {}): Coleta => ({
  fonte,
  iniciadaEm: '2026-12-24T10:00:00Z',
  terminadaEm: '2026-12-24T10:00:05Z',
  resultado: 'sucesso',
  novas: 0,
  atualizadas: 0,
  semMudanca: 0,
  recebidas: 0,
  erro: null,
  aviso: null,
  ...mudar,
});

describe('resumo da coleta', () => {
  it('conta as vagas novas e as fontes que trouxeram vagas', () => {
    expect(resumoDaColeta([coleta('frontendbr', { novas: 3 }), coleta('email', { novas: 9 }), coleta('backendbr')])).toEqual({
      tom: 'sucesso',
      texto: '12 vagas novas de 2 fontes.',
    });
    expect(resumoDaColeta([coleta('email', { novas: 1 })]).texto).toBe('1 vaga nova de 1 fonte.');
  });

  it('sem vaga nova, diz isso; falhas e avisos entram no resumo', () => {
    expect(resumoDaColeta([coleta('frontendbr')])).toEqual({ tom: 'info', texto: 'Nenhuma vaga nova.' });
    const resumo = resumoDaColeta([
      coleta('frontendbr', { novas: 2 }),
      coleta('backendbr', { resultado: 'falha', erro: 'Fora do ar.' }),
      coleta('programathor', { aviso: 'Coleta suspeita.' }),
    ]);
    expect(resumo).toEqual({ tom: 'alerta', texto: '2 vagas novas de 1 fonte. 1 fonte falhou. 1 fonte pede atenção.' });
  });

  it('detalhe por fonte, com os problemas primeiro', () => {
    const coletas = [
      coleta('email'),
      coleta('frontendbr', { novas: 2, atualizadas: 1 }),
      coleta('backendbr', { resultado: 'falha', erro: 'Fora do ar.' }),
    ];
    expect(ordenarColetas(coletas).map((c) => c.fonte)).toEqual(['backendbr', 'frontendbr', 'email']);
    expect(descreverColeta(coletas[1]!)).toMatch(/: 2 novas, 1 atualizada\.$/);
    expect(descreverColeta(coletas[0]!)).toMatch(/: nada novo\.$/);
    expect(descreverColeta(coletas[2]!)).toMatch(/falhou em .*Fora do ar\. As vagas desta fonte podem estar desatualizadas\.$/);
  });
});

describe('coletas automáticas vistas pela tela aberta', () => {
  const as = (fonte: string, terminadaEm: string, novas = 0) => coleta(fonte, { terminadaEm, novas });

  it('na primeira consulta nada é novo; depois, só o que terminou depois da última vista', () => {
    const antes = [as('email', '2026-12-24T10:00:00.000Z'), as('frontendbr', '2026-12-24T08:00:00.000Z')];
    const primeira = coletasDepoisDe(antes, null);
    expect(primeira).toEqual({ novas: [], ate: '2026-12-24T10:00:00.000Z' });
    const depois = [as('email', '2026-12-24T10:30:00.000Z', 4), as('frontendbr', '2026-12-24T08:00:00.000Z')];
    expect(coletasDepoisDe(depois, primeira.ate)).toEqual({ novas: [depois[0]], ate: '2026-12-24T10:30:00.000Z' });
    expect(coletasDepoisDe(depois, '2026-12-24T10:30:00.000Z').novas).toEqual([]);
  });

  it('sem coleta nenhuma, continua sem marco', () => {
    expect(coletasDepoisDe([], null)).toEqual({ novas: [], ate: null });
  });
});
