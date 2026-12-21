import type { Modelo, Nivel } from '@radar/contratos';

const NIVEIS: [Nivel, RegExp][] = [
  ['estagio', /\b(est[aá]gio|estagi[aá]ri[oa]|intern|internship)\b/i],
  ['trainee', /\btrainee\b/i],
  ['junior', /\b(j[uú]nior|jr)\b/i],
  ['inicial', /\b(early[ -]career|entry[ -]level|(new )?grad(uate)?s?)\b/i],
  ['pleno', /\bpleno\b/i],
  ['senior', /\b(s[eê]nior|sr)\b/i],
  ['especialista', /\b(especialista|specialist)\b/i],
];

const MODELOS: [Modelo, RegExp][] = [
  ['remoto', /\b(remot[oa]|remote|home[ -]?office)\b/i],
  ['hibrido', /\b(h[ií]brid[oa]|hybrid)\b/i],
  ['presencial', /\b(presencial|alocad[oa]|on-?site)\b/i],
];

export function detectarNiveis(texto: string): Nivel[] {
  return NIVEIS.filter(([, padrao]) => padrao.test(texto)).map(([nivel]) => nivel);
}

// Vale o primeiro texto que aponta um único modelo. Se todos forem ambíguos, não adivinha.
export function detectarModelo(...textos: string[]): Modelo | null {
  for (const texto of textos) {
    const achados = MODELOS.filter(([, padrao]) => padrao.test(texto));
    if (achados.length === 1 && achados[0]) return achados[0][0];
  }
  return null;
}
