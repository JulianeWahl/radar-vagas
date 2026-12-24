export const TAMANHO_DO_TOP = 10;
export const NOTA_MINIMA_DO_TOP = 60;
export const MAXIMO_POR_FONTE = 4;
/** "Pleno possível" entra no Top 10, mas sem tomar o lugar das vagas de júnior: no máximo 3 por dia. */
export const MAXIMO_DE_PLENO_POSSIVEL = 3;

export type VagaParaTop = { id: number; grupo: string; fonte: string; plenoPossivel?: boolean };

export type VagaParaOrdenar = { id: number; nota: number | null; data: Date | string | number; pais: string | null; afirmativaParaVoce: string | null };

/**
 * A ordem das candidatas ao Top 10: afirmativa para você antes, depois a maior nota, a mais nova.
 * Com priorizarBrasil, entre vagas com a mesma nota, a do Brasil vem antes da mais nova. A nota não muda.
 */
export function ordenarParaTop<T extends VagaParaOrdenar>(vagas: T[], { priorizarBrasil }: { priorizarBrasil: boolean }): T[] {
  const tempo = (v: T) => new Date(v.data).getTime();
  return [...vagas].sort(
    (a, b) =>
      Number(b.afirmativaParaVoce !== null) - Number(a.afirmativaParaVoce !== null) ||
      (b.nota ?? -1) - (a.nota ?? -1) ||
      (priorizarBrasil ? Number(b.pais === 'Brasil') - Number(a.pais === 'Brasil') : 0) ||
      tempo(b) - tempo(a) ||
      a.id - b.id,
  );
}

/**
 * Escolhe na ordem recebida (da maior nota para a menor), pulando a vaga de uma empresa que já entrou
 * e a de uma fonte que já tem o máximo, e o "pleno possível" além de 3. As já escolhidas contam para os limites.
 */
export function escolherTop<T extends VagaParaTop>(
  candidatas: T[],
  jaEscolhidas: VagaParaTop[],
  quantas: number,
  maximoPorFonte = MAXIMO_POR_FONTE,
): T[] {
  const empresas = new Set(jaEscolhidas.map((vaga) => vaga.grupo));
  const porFonte = new Map<string, number>();
  for (const { fonte } of jaEscolhidas) porFonte.set(fonte, (porFonte.get(fonte) ?? 0) + 1);
  let plenos = jaEscolhidas.filter((vaga) => vaga.plenoPossivel).length;

  const escolhidas: T[] = [];
  for (const vaga of candidatas) {
    if (escolhidas.length >= quantas) break;
    if (empresas.has(vaga.grupo) || (porFonte.get(vaga.fonte) ?? 0) >= maximoPorFonte) continue;
    if (vaga.plenoPossivel === true && plenos >= MAXIMO_DE_PLENO_POSSIVEL) continue;
    if (vaga.plenoPossivel === true) plenos += 1;
    escolhidas.push(vaga);
    empresas.add(vaga.grupo);
    porFonte.set(vaga.fonte, (porFonte.get(vaga.fonte) ?? 0) + 1);
  }
  return escolhidas;
}

/** O dia do computador, como texto: a lista vira à meia-noite local, não à de Greenwich. */
export function diaLocal(agora: Date): string {
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}
