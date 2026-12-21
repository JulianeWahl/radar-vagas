// Todos os números da nota ficam aqui. A API recalcula as vagas ao reiniciar.
export const PESOS = {
  pontoDePartida: 30,

  nivelInicial: 30,
  nivelPleno: -15,
  nivelSenior: -35,

  tecnologiaPrincipal: { cada: 8, maximo: 24 },
  outraTecnologia: { cada: 2, maximo: 6 },
  tecnologiaCentralDesconhecida: -25,
  outraTecnologiaDesconhecidaNoTitulo: -6,

  remotoAceitaBrasil: 10,
  remotoRestrito: -40,
  vistoRecusado: -40,
  vistoNaoInformado: -20,

  anosAcima: { cada: -5, maximo: -25 },
  inglesAvancado: -15,
  alemaoAvancado: -20,
};

export type Pesos = typeof PESOS;
