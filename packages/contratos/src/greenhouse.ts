/**
 * Empresas das listas (empresas.json e empresas acompanhadas) que comprovadamente publicam no Greenhouse: a lista
 * marca "Greenhouse" e a Job Board API pública tem um quadro com o nome da empresa. Conferido em 24/12/2026.
 */
export const QUADROS_GREENHOUSE = [
  { quadro: 'rdstation', empresa: 'RD Station' },
  { quadro: 'ebanx', empresa: 'EBANX' },
  { quadro: 'stone', empresa: 'Stone' },
  { quadro: 'gympass', empresa: 'Wellhub' },
  { quadro: 'vtex', empresa: 'VTEX' },
  { quadro: 'zupinnovation', empresa: 'Zup Innovation' },
  { quadro: 'quintoandar', empresa: 'QuintoAndar' },
] as const;

const PREFIXO_GREENHOUSE = 'greenhouse-';

/** Cada quadro é uma fonte: "greenhouse-vtex". */
export const fonteDoQuadro = (quadro: string): string => `${PREFIXO_GREENHOUSE}${quadro}`;

/** "Greenhouse · VTEX", ou null se a fonte não é de um quadro do Greenhouse. */
export function nomeDoQuadro(fonte: string): string | null {
  if (!fonte.startsWith(PREFIXO_GREENHOUSE)) return null;
  const quadro = fonte.slice(PREFIXO_GREENHOUSE.length);
  const empresa = QUADROS_GREENHOUSE.find((q) => q.quadro === quadro)?.empresa ?? quadro;
  return `Greenhouse · ${empresa}`;
}
