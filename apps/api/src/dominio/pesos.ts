// Todos os números da nota ficam aqui. A API recalcula as vagas ao reiniciar.
// Os bônus máximos somam exatamente 100 (o teste confere): só a vaga que ganha todos chega a 100.
// Antes eles somavam 115 e o teto cortava, empatando vagas diferentes em 100.
export const PESOS = {
  pontoDePartida: 26,

  nivelInicial: 26,
  nivelPleno: -13,
  nivelSenior: -30,
  nivelNaoInformado: -9,
  estagioExigeMatricula: -35,

  tecnologiaPrincipal: { cada: 7, maximo: 21 },
  tecnologiaComplementar: { cada: 2, maximo: 4 },
  centradaEm: { foco: 9, principal: 0, complementar: -9, basica: -17, desconhecida: -22 },
  outraTecnologiaDesconhecidaNoTitulo: -5,

  remotoAceitaBrasil: 9,
  remotoRestrito: -35,
  vistoRecusado: -35,
  vistoNaoInformado: -17,

  // Pela idade do anúncio. Entre 31 e 60 dias, nada muda.
  idade: { ate7Dias: 5, ate30Dias: 2, acima60Dias: -9 },

  anosAcima: { cada: -4, maximo: -22 },
  inglesAvancado: -13,
  alemaoAvancado: -17,
  // Anúncio escrito em idioma que não é português nem inglês.
  anuncioEmOutroIdioma: -17,
};

export type Pesos = typeof PESOS;

/** A maior soma possível: cada critério no seu melhor caso. */
export function somaDosBonusMaximos(pesos: Pesos = PESOS): number {
  const { pontoDePartida, nivelInicial, tecnologiaPrincipal, tecnologiaComplementar, centradaEm, remotoAceitaBrasil, idade } = pesos;
  return (
    pontoDePartida +
    nivelInicial +
    tecnologiaPrincipal.maximo +
    tecnologiaComplementar.maximo +
    Math.max(...Object.values(centradaEm)) +
    remotoAceitaBrasil +
    Math.max(idade.ate7Dias, idade.ate30Dias)
  );
}
