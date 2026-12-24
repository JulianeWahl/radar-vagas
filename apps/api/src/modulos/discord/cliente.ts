import { z } from 'zod';
import { ErroFonte } from '../../infra/http';

// O radar só LÊ o Discord, com um bot seu: nunca envia, apaga, edita, reage nem entra em servidor.
// Este é o único arquivo que fala com a API do Discord, e só com GET (o teste de limites confere).
const API = 'https://discord.com/api/v10';
const POR_PAGINA = 100;
/** O Discord conta o tempo dos ids a partir de 2015. */
const EPOCA_DO_DISCORD = 1_420_070_400_000n;

const esquemaComponente: z.ZodType<ComponenteDoDiscord> = z.lazy(() =>
  z.looseObject({
    type: z.number(),
    style: z.number().optional(),
    content: z.string().optional(),
    label: z.string().optional(),
    url: z.string().optional(),
    components: z.array(esquemaComponente).optional(),
    accessory: esquemaComponente.optional(),
  }),
);

const esquemaMensagem = z.looseObject({
  id: z.string(),
  timestamp: z.string(),
  content: z.string().default(''),
  embeds: z
    .array(
      z.looseObject({
        title: z.string().optional(),
        description: z.string().optional(),
        url: z.string().optional(),
        fields: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
      }),
    )
    .default([]),
  components: z.array(esquemaComponente).default([]),
});

const esquemaCanal = z.looseObject({
  id: z.string(),
  name: z.string().nullable().optional(),
  last_message_id: z.string().nullable().optional(),
});

export type ComponenteDoDiscord = {
  type: number;
  style?: number | undefined;
  content?: string | undefined;
  label?: string | undefined;
  url?: string | undefined;
  components?: ComponenteDoDiscord[] | undefined;
  accessory?: ComponenteDoDiscord | undefined;
};
export type MensagemDoDiscord = z.infer<typeof esquemaMensagem>;
export type CanalDoDiscord = { id: string; nome: string | null; ultimaMensagemId: string | null };

export type ClienteDiscord = {
  canal(id: string): Promise<CanalDoDiscord>;
  /** As mensagens depois do id, da mais antiga para a mais nova, até o limite. */
  mensagens(canalId: string, depoisDe: string, limite: number): Promise<MensagemDoDiscord[]>;
};

type Buscar = (url: string, init: { method: 'GET'; headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>;

export function criarClienteDiscord(token: string, buscar: Buscar = fetch): ClienteDiscord {
  async function ler<T>(caminho: string, esquema: z.ZodType<T>, tentativa = 1): Promise<T> {
    let resposta: Response;
    try {
      resposta = await buscar(`${API}${caminho}`, {
        method: 'GET',
        // O token só vai no cabeçalho. Nenhuma mensagem de erro daqui o repete.
        headers: { Authorization: `Bot ${token}`, 'User-Agent': 'RadarDeVagas (leitura, 1.0)' },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (erro) {
      throw new ErroFonte('rede', 'Não foi possível conectar ao Discord. Confira sua internet.', erro instanceof Error ? erro.message : undefined);
    }
    if (resposta.status === 429 && tentativa < 3) {
      // O Discord diz quanto esperar. Espera no máximo 5 segundos e tenta de novo.
      const corpo = z.object({ retry_after: z.number() }).safeParse(await resposta.json().catch(() => null));
      const espera = Math.min(5, corpo.data?.retry_after ?? 1);
      await new Promise((pronto) => setTimeout(pronto, espera * 1000));
      return ler(caminho, esquema, tentativa + 1);
    }
    if (!resposta.ok) throw erroDoDiscord(resposta.status);
    const resultado = esquema.safeParse(await resposta.json().catch(() => null));
    if (!resultado.success) throw new ErroFonte('formato', 'O Discord respondeu num formato inesperado.');
    return resultado.data;
  }

  return {
    async canal(id) {
      const canal = await ler(`/channels/${encodeURIComponent(id)}`, esquemaCanal);
      return { id: canal.id, nome: canal.name ?? null, ultimaMensagemId: canal.last_message_id ?? null };
    },

    async mensagens(canalId, depoisDe, limite) {
      const lidas: MensagemDoDiscord[] = [];
      let depois = depoisDe;
      while (lidas.length < limite) {
        // Com "after", o Discord devolve as 100 seguintes; a ordem da lista não é garantida, então ordena.
        const pagina = await ler(`/channels/${encodeURIComponent(canalId)}/messages?after=${depois}&limit=${POR_PAGINA}`, z.array(esquemaMensagem));
        if (pagina.length === 0) break;
        pagina.sort((a, b) => compararIds(a.id, b.id));
        lidas.push(...pagina);
        depois = pagina.at(-1)?.id ?? depois;
        if (pagina.length < POR_PAGINA) break;
      }
      return lidas.slice(0, limite);
    },
  };
}

function erroDoDiscord(status: number): ErroFonte {
  if (status === 401) return new ErroFonte('4xx', 'O Discord recusou o token do bot. Confira DISCORD_TOKEN no .env (ou gere outro no Developer Portal).', undefined, status);
  if (status === 403)
    return new ErroFonte('4xx', 'O bot não tem acesso ao canal. No Discord, dê a ele "Ver canal" e "Ler histórico de mensagens" nesse canal.', undefined, status);
  if (status === 404) return new ErroFonte('4xx', 'O canal não existe ou o bot não está no servidor. Confira DISCORD_CANAL no .env.', undefined, status);
  if (status === 429) return new ErroFonte('limite', 'O Discord pediu para esperar. Tente de novo em alguns minutos.', undefined, status);
  return new ErroFonte(status >= 500 ? '5xx' : '4xx', `O Discord respondeu com erro ${status}.`, undefined, status);
}

/** Ids do Discord são números grandes: comparar como texto erra quando o tamanho muda. */
export function compararIds(a: string, b: string): number {
  const diferenca = BigInt(a) - BigInt(b);
  return diferenca === 0n ? 0 : diferenca < 0n ? -1 : 1;
}

/** O menor id possível de uma mensagem enviada no momento dado: serve de "after" para voltar no tempo. */
export function idDoMomento(momento: Date): string {
  return String((BigInt(momento.getTime()) - EPOCA_DO_DISCORD) << 22n);
}

/** O momento em que a mensagem com este id foi enviada. */
export function momentoDoId(id: string): Date {
  return new Date(Number((BigInt(id) >> 22n) + EPOCA_DO_DISCORD));
}
