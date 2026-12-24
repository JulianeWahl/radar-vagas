// Todos os números da nota ficam aqui. A API recalcula as vagas ao reiniciar.
// Os bônus máximos somam exatamente 100 (o teste confere): só a vaga que ganha todos chega a 100.
// Antes eles somavam 115 e o teto cortava, empatando vagas diferentes em 100.
export const PESOS = {
  pontoDePartida: 26,

  nivelInicial: 26,
  nivelPleno: -13,
  // "Pleno I", "Pleno de entrada": desconto pequeno, porque é o degrau logo acima do júnior.
  nivelPlenoDeEntrada: -5,
  // "Pleno possível": até 2 anos, stack do seu foco, sem liderança, arquitetura nem inglês avançado obrigatório.
  nivelPlenoPossivel: -5,
  nivelSenior: -30,
  nivelNaoInformado: -9,
  // Só na vaga de estágio que você colou: as coletadas são descartadas.
  nivelEstagio: -30,

  tecnologiaPrincipal: { cada: 7, maximo: 21 },
  tecnologiaComplementar: { cada: 2, maximo: 4 },
  centradaEm: { foco: 9, principal: 0, complementar: -9, basica: -17, desconhecida: -22 },
  outraTecnologiaDesconhecidaNoTitulo: -5,

  remotoAceitaBrasil: 9,
  // Híbrido ou presencial numa das cidades de interesse do perfil. Nunca soma com o remoto: a soma máxima não muda.
  cidadeDeInteresse: 9,
  remotoRestrito: -35,
  vistoRecusado: -35,
  vistoNaoInformado: -17,

  // Pela idade do anúncio. Entre 8 e 30 dias, nada muda. Combina com a fila, que mostra 30 dias.
  idade: { ate7Dias: 5, acima30Dias: -9 },

  anosAcima: { cada: -4, maximo: -22 },
  inglesAvancado: -13,
  alemaoAvancado: -17,
  // Anúncio escrito em idioma que não é português nem inglês.
  anuncioEmOutroIdioma: -17,
};

export type Pesos = typeof PESOS;

/** A maior soma possível: cada critério no seu melhor caso. */
export function somaDosBonusMaximos(pesos: Pesos = PESOS): number {
  const { pontoDePartida, nivelInicial, tecnologiaPrincipal, tecnologiaComplementar, centradaEm, remotoAceitaBrasil, cidadeDeInteresse, idade } =
    pesos;
  return (
    pontoDePartida +
    nivelInicial +
    tecnologiaPrincipal.maximo +
    tecnologiaComplementar.maximo +
    Math.max(...Object.values(centradaEm)) +
    // A vaga é remota ou não: vale o maior dos dois bônus de lugar.
    Math.max(remotoAceitaBrasil, cidadeDeInteresse) +
    idade.ate7Dias
  );
}
