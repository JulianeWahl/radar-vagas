import { z } from 'zod';

export const esquemaPedidoColeta = z.object({
  fontes: z.array(z.string()).min(1, 'Escolha pelo menos uma fonte.').optional(),
});

export const esquemaColeta = z.object({
  fonte: z.string(),
  iniciadaEm: z.iso.datetime(),
  terminadaEm: z.iso.datetime(),
  resultado: z.enum(['sucesso', 'falha']),
  novas: z.number().int(),
  atualizadas: z.number().int(),
  semMudanca: z.number().int(),
  /** Quantas vagas a fonte devolveu. */
  recebidas: z.number().int().nullable(),
  erro: z.string().nullable(),
  /** Ex.: "Coleta suspeita". A coleta deu certo, mas pede atenção. */
  aviso: z.string().nullable(),
});

export const esquemaColetas = z.object({ coletas: z.array(esquemaColeta) });

export type Coleta = z.infer<typeof esquemaColeta>;
export type Coletas = z.infer<typeof esquemaColetas>;
