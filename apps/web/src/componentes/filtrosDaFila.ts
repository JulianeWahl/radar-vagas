import { IDADE_PADRAO, type ListaVagas } from '@radar/contratos';
import { NOME_DO_MODELO, NOME_DO_NIVEL, nomeDaFonte, nomeDoPais } from './rotulos';

/** Os filtros da fila. A aba (lista), a página e o grupo não são filtros: não vão para as etiquetas nem ficam guardados. */
export const FILTROS = ['fonte', 'nivel', 'modelo', 'pais', 'plenoPossivel', 'dias', 'notaMin'] as const;
export type NomeDoFiltro = (typeof FILTROS)[number];

/** Onde o navegador guarda os filtros, para lembrar ao abrir o radar de novo. Só nesta máquina, nunca no servidor. */
export const CHAVE_DOS_FILTROS = 'radar:filtros-da-fila';

type Guarda = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Só os filtros, sem a aba, a página nem o grupo. */
export function soFiltros(parametros: URLSearchParams): URLSearchParams {
  const filtros = new URLSearchParams();
  for (const nome of FILTROS) {
    const valor = parametros.get(nome);
    if (valor) filtros.set(nome, valor);
  }
  return filtros;
}

export function temFiltro(parametros: URLSearchParams): boolean {
  return FILTROS.some((nome) => parametros.has(nome));
}

export function guardarFiltros(parametros: URLSearchParams, guarda: Guarda | undefined): void {
  if (!guarda) return;
  const filtros = soFiltros(parametros).toString();
  try {
    if (filtros) guarda.setItem(CHAVE_DOS_FILTROS, filtros);
    else guarda.removeItem(CHAVE_DOS_FILTROS);
  } catch {
    // Navegador sem espaço ou em modo privado: os filtros continuam no endereço.
  }
}

/** Os filtros guardados, só com nomes conhecidos. Um valor estranho é descartado pela própria API. */
export function filtrosGuardados(guarda: Guarda | undefined): URLSearchParams {
  try {
    return soFiltros(new URLSearchParams(guarda?.getItem(CHAVE_DOS_FILTROS) ?? ''));
  } catch {
    return new URLSearchParams();
  }
}

/** O endereço de uma aba com os mesmos filtros: trocar de aba não perde a busca. A página volta à primeira. */
export function enderecoDaAba(lista: string, parametros: URLSearchParams): string {
  const novos = soFiltros(parametros);
  if (lista !== 'fila') novos.set('lista', lista);
  const busca = novos.toString();
  return busca ? `/fila?${busca}` : '/fila';
}

/** Os filtros sem um deles, mantendo a aba. */
export function semFiltro(parametros: URLSearchParams, nome: NomeDoFiltro): URLSearchParams {
  const novos = new URLSearchParams(parametros);
  novos.delete(nome);
  novos.delete('pagina');
  return novos;
}

/** A aba atual, sem nenhum filtro. */
export function semFiltros(parametros: URLSearchParams): URLSearchParams {
  const novos = new URLSearchParams();
  const lista = parametros.get('lista');
  if (lista) novos.set('lista', lista);
  return novos;
}

const NOME_DO_DIA: Record<string, string> = {
  '7': 'Últimos 7 dias',
  '15': 'Últimos 15 dias',
  '30': 'Últimos 30 dias',
  '90': 'Últimos 90 dias',
  todas: 'Todas as datas',
};

/** As etiquetas dos filtros ativos, na ordem do painel, com o nome que aparece na tela. */
export function etiquetasDosFiltros(parametros: URLSearchParams): { nome: NomeDoFiltro; texto: string }[] {
  const texto = (nome: NomeDoFiltro, valor: string): string => {
    switch (nome) {
      case 'fonte':
        return `Fonte: ${nomeDaFonte(valor)}`;
      case 'nivel':
        return `Nível: ${NOME_DO_NIVEL[valor as keyof typeof NOME_DO_NIVEL] ?? valor}`;
      case 'modelo':
        return `Modelo: ${NOME_DO_MODELO[valor as keyof typeof NOME_DO_MODELO] ?? valor}`;
      case 'pais':
        return `Local: ${nomeDoPais(valor)}`;
      case 'plenoPossivel':
        return 'Pleno possível';
      case 'dias':
        return NOME_DO_DIA[valor] ?? `${valor} dias`;
      case 'notaMin':
        return `Nota ${valor} ou mais`;
    }
  };
  return FILTROS.flatMap((nome) => {
    const valor = parametros.get(nome);
    // A idade padrão não é filtro escolhido: só aparece quando muda.
    if (!valor || (nome === 'dias' && valor === String(IDADE_PADRAO))) return [];
    return [{ nome, texto: texto(nome, valor) }];
  });
}

export type OpcoesDosFiltros = ListaVagas['opcoes'];
