/** A vaga que você colou ou mandou em print na tela "Analisar vaga". */
export const FONTE_ANALISADA = 'analisada';

/** A leitura dos grupos do Telegram, como uma fonte só, na lista de coletas. */
export const FONTE_TELEGRAM = 'telegram';

const PREFIXO_TELEGRAM = 'Telegram · ';

/** Cada grupo é uma fonte, com o nome que aparece na tela: "Telegram · nome do grupo". */
export const fonteDoGrupo = (nome: string): string => `${PREFIXO_TELEGRAM}${nome}`.slice(0, 200);

export const ehDoTelegram = (fonte: string): boolean => fonte.startsWith(PREFIXO_TELEGRAM);

/** Mensagens de pessoas, e não anúncios de site: o radar procura sinais de golpe nelas. */
export const conferirGolpe = (fonte: string): boolean => fonte === FONTE_ANALISADA || ehDoTelegram(fonte);

/** Os avisos de golpe começam assim, para a tela mostrar com destaque. */
export const PREFIXO_GOLPE = 'Pode ser golpe: ';
