import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_FILTROS, enderecoDaAba, etiquetasDosFiltros, filtrosGuardados, guardarFiltros, semFiltro, semFiltros, soFiltros } from './filtrosDaFila';

function guardaNaMemoria() {
  const dados = new Map<string, string>();
  return {
    dados,
    getItem: (chave: string) => dados.get(chave) ?? null,
    setItem: (chave: string, valor: string) => void dados.set(chave, valor),
    removeItem: (chave: string) => void dados.delete(chave),
  };
}

describe('filtros da fila', () => {
  const atuais = new URLSearchParams('lista=puladas&fonte=linkedin&nivel=junior&pagina=3&grupo=x&outro=1');

  it('trocar de aba mantém os filtros e volta à primeira página', () => {
    expect(enderecoDaAba('descartadas', atuais)).toBe('/fila?fonte=linkedin&nivel=junior&lista=descartadas');
    expect(enderecoDaAba('fila', atuais)).toBe('/fila?fonte=linkedin&nivel=junior');
    expect(enderecoDaAba('fila', new URLSearchParams('lista=puladas'))).toBe('/fila');
  });

  it('guarda só os filtros e lembra deles depois; sem filtro, apaga o guardado', () => {
    const guarda = guardaNaMemoria();
    guardarFiltros(atuais, guarda);
    expect(guarda.dados.get(CHAVE_DOS_FILTROS)).toBe('fonte=linkedin&nivel=junior');
    expect(filtrosGuardados(guarda).toString()).toBe('fonte=linkedin&nivel=junior');
    guardarFiltros(new URLSearchParams('lista=fila'), guarda);
    expect(guarda.dados.has(CHAVE_DOS_FILTROS)).toBe(false);
  });

  it('ignora nomes desconhecidos no que estava guardado e funciona sem armazenamento', () => {
    const guarda = guardaNaMemoria();
    guarda.setItem(CHAVE_DOS_FILTROS, 'fonte=indeed&lista=puladas&qualquer=1');
    expect(filtrosGuardados(guarda).toString()).toBe('fonte=indeed');
    expect(filtrosGuardados(undefined).toString()).toBe('');
    expect(() => guardarFiltros(atuais, undefined)).not.toThrow();
  });

  it('tira um filtro ou todos, mantendo a aba', () => {
    expect(semFiltro(atuais, 'fonte').toString()).toBe('lista=puladas&nivel=junior&grupo=x&outro=1');
    expect(semFiltros(atuais).toString()).toBe('lista=puladas');
    expect(soFiltros(atuais).toString()).toBe('fonte=linkedin&nivel=junior');
  });

  it('as etiquetas usam os nomes da tela e escondem a idade padrão', () => {
    const parametros = new URLSearchParams('fonte=greenhouse-vtex&nivel=junior&modelo=hibrido&pais=nao_informado&plenoPossivel=sim&dias=30&notaMin=60');
    expect(etiquetasDosFiltros(parametros).map((e) => e.texto)).toEqual([
      'Fonte: Greenhouse · VTEX',
      'Nível: Júnior',
      'Modelo: Híbrido',
      'Local: Não informado',
      'Pleno possível',
      'Nota 60 ou mais',
    ]);
    expect(etiquetasDosFiltros(new URLSearchParams('dias=todas'))[0]?.texto).toBe('Todas as datas');
  });
});
