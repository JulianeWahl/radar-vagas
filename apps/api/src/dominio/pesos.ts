// Todos os números da nota ficam aqui. A API recalcula as vagas ao reiniciar.
export const PESOS = {
  pontoDePartida: 30,

  nivelInicial: 30,
  nivelPleno: -15,
  nivelSenior: -35,
  nivelNaoInformado: -10,
  estagioExigeMatricula: -40,

  tecnologiaPrincipal: { cada: 8, maximo: 24 },
  tecnologiaComplementar: { cada: 2, maximo: 6 },
  centradaEm: { foco: 10, principal: 0, complementar: -10, basica: -20, desconhecida: -25 },
  outraTecnologiaDesconhecidaNoTitulo: -6,

  remotoAceitaBrasil: 10,
  remotoRestrito: -40,
  vistoRecusado: -40,
  vistoNaoInformado: -20,

  // Pela idade do anúncio. Entre 31 e 60 dias, nada muda.
  idade: { ate7Dias: 5, ate30Dias: 2, acima60Dias: -10 },

  anosAcima: { cada: -5, maximo: -25 },
  inglesAvancado: -15,
  alemaoAvancado: -20,
  // Anúncio escrito em idioma que não é português nem inglês.
  anuncioEmOutroIdioma: -20,
};

export type Pesos = typeof PESOS;
