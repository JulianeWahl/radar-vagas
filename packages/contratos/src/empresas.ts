import { z } from 'zod';

const texto = z.string().trim().min(1).max(100);

// A lista é editada à mão, então o erro precisa dizer qual campo está errado.
export const esquemaEmpresa = z.strictObject({
  cidade: texto,
  empresa: texto,
  ondePublica: texto,
  // Opcional: a empresa acompanhada pelo botão entra mesmo quando a vaga não traz o link.
  link: z.url({ protocol: /^https?$/, error: 'Use um link completo, começando com http:// ou https://.' }).optional(),
  observacao: z.string().trim().min(1).max(300).optional(),
  // Outros nomes com que a empresa aparece nas vagas, como o nome antigo ("WestRock").
  outrosNomes: z.array(texto).max(10).optional(),
  // Empresa de outra área (indústria, por exemplo): na tela, só as vagas de tecnologia.
  soTecnologia: z.boolean().optional(),
  // Começa com "Me avisar" ligado. O botão da tela muda isso, gravando em dados/, fora do Git.
  meAvisar: z.boolean().optional(),
});

export const esquemaEmpresas = z.array(esquemaEmpresa).max(500);

export type Empresa = z.infer<typeof esquemaEmpresa>;

/** Uma vaga do radar na seção "Vagas abertas" da empresa. */
export const esquemaVagaDaEmpresa = z.object({
  id: z.number().int(),
  titulo: z.string(),
  nota: z.number().int().nullable(),
  /** A última vez que a vaga apareceu numa coleta. */
  vistaEm: z.iso.datetime(),
  /** Quando entrou no radar. */
  criadaEm: z.iso.datetime(),
  /** Vaga de tecnologia nova (dos últimos dias) em empresa com "Me avisar": destaque na tela e aviso do navegador. */
  destaque: z.boolean().default(false),
});
export type VagaDaEmpresa = z.infer<typeof esquemaVagaDaEmpresa>;

/** Como a tela mostra cada empresa: com as candidaturas feitas para ela e as vagas abertas no radar. */
export const esquemaEmpresaNaLista = esquemaEmpresa.extend({
  candidaturas: z.number().int().min(0),
  ultimaCandidatura: z.iso.datetime().nullable(),
  /** As vagas abertas da empresa no radar, da mais nova para a mais antiga. */
  vagas: z.array(esquemaVagaDaEmpresa).default([]),
  /** Quantas vagas abertas a empresa tem no radar; a lista mostra só as mais novas. */
  totalDeVagas: z.number().int().min(0).default(0),
  /** Quando uma vaga da empresa foi vista pela última vez numa coleta. */
  ultimaVagaVistaEm: z.iso.datetime().nullable().default(null),
  /** "Me avisar" ligado: o do empresas.json, ou o que você escolheu na tela. */
  meAvisar: z.boolean().default(false),
});
export const esquemaListaEmpresas = z.array(esquemaEmpresaNaLista);
export type EmpresaNaLista = z.infer<typeof esquemaEmpresaNaLista>;

export const esquemaAvisarEmpresa = z.strictObject({ empresa: texto, ligado: z.boolean() });
export const esquemaResultadoAvisar = z.object({ empresa: z.string(), meAvisar: z.boolean() });
export type ResultadoAvisar = z.infer<typeof esquemaResultadoAvisar>;

export const esquemaAcompanhar = z.strictObject({ vagaId: z.number().int().positive() });

export const esquemaResultadoAcompanhar = z.object({ empresa: esquemaEmpresa, nova: z.boolean() });
export type ResultadoAcompanhar = z.infer<typeof esquemaResultadoAcompanhar>;

/**
 * Chave para comparar nomes: "Acme Fictícia", "ACME FICTICIA" e "acme  ficticia" são a mesma empresa.
 * Não tira "Ltda" nem "S.A.": isso juntaria empresas diferentes por engano.
 */
export function chaveDaEmpresa(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * A vaga é desta empresa? "Smurfit Westrock Brasil" e "Mili S/A" contam como "Smurfit Westrock" e "Mili",
 * mas "Milium" não conta como "Mili": o nome precisa terminar numa palavra inteira.
 */
export function vagaDaEmpresa(empresaDaVaga: string | null, nomes: string[]): boolean {
  if (!empresaDaVaga) return false;
  const daVaga = chaveDaEmpresa(empresaDaVaga);
  return nomes.some((nome) => {
    const chave = chaveDaEmpresa(nome);
    return chave !== '' && (daVaga === chave || daVaga.startsWith(`${chave} `));
  });
}

// No título vale o termo mais amplo; na descrição, só o que não aparece em vaga de outra área.
const TECNOLOGIA_NO_TITULO =
  /\b(ti|t\.i\.?|tecnologia|sistemas?|software|desenvolv\w*|dev|devops|programador\w*|full[ -]?stack|front[ -]?end|back[ -]?end|dados|data|bi|analytics|suporte|help ?desk|service ?desk|infraestrutura|redes|seguran[cç]a da informa[cç][aã]o|ciberseguran[cç]a|qa|analista de testes|sap|erp|web|mobile|cloud|banco de dados|dba|inform[aá]tica)\b/i;
const TECNOLOGIA_NA_DESCRICAO =
  /\b(desenvolvedor\w*|programador\w*|desenvolvimento de software|engenharia de software|tecnologia da informa[cç][aã]o|suporte (t[eé]cnico )?de ti|analista de sistemas|ci[eê]ncia de dados|engenheir[oa] de dados|full[ -]?stack|front[ -]?end|back[ -]?end|javascript|typescript|python|java|react|node(\.js)?|sql|power bi)\b/i;

/** Vaga de tecnologia (TI, sistemas, desenvolvimento, dados, suporte de TI), pelo título e pela descrição. */
export function vagaDeTecnologia(titulo: string, descricao = ''): boolean {
  const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '');
  if (TECNOLOGIA_NO_TITULO.test(semAcento(titulo))) {
    // "Suporte" sozinho também é suporte de vendas ou de produção: precisa de outro sinal.
    if (!/\bsuporte\b/i.test(titulo) || /\b(ti|t\.i\.?|tecnico|sistemas?|informatica|help ?desk|service ?desk)\b/i.test(semAcento(titulo)))
      return true;
  }
  return TECNOLOGIA_NA_DESCRICAO.test(semAcento(descricao));
}

/** Uma vaga aberta do radar, com a descrição para o filtro de tecnologia. */
export type VagaAberta = Omit<VagaDaEmpresa, 'destaque'> & { empresa: string; descricao: string };

/** Por quantos dias uma vaga nova de empresa com "Me avisar" fica em destaque. */
export const DIAS_DE_DESTAQUE = 7;

/** Até quantas vagas a tela mostra por empresa. */
export const VAGAS_POR_EMPRESA = 10;

/**
 * As vagas abertas da empresa, na ordem em que vêm (a mais nova primeiro), e quando uma delas foi vista pela
 * última vez numa coleta. Empresa marcada com soTecnologia fica só com as vagas de tecnologia.
 */
export function vagasAbertasDaEmpresa(
  empresa: Empresa,
  abertas: VagaAberta[],
  { meAvisar = false, agora = new Date() }: { meAvisar?: boolean; agora?: Date } = {},
): { vagas: VagaDaEmpresa[]; totalDeVagas: number; ultimaVagaVistaEm: string | null } {
  const nomes = [empresa.empresa, ...(empresa.outrosNomes ?? [])];
  const daEmpresa = abertas.filter(
    (v) => vagaDaEmpresa(v.empresa, nomes) && (!empresa.soTecnologia || vagaDeTecnologia(v.titulo, v.descricao)),
  );
  const ultima = daEmpresa.reduce<string | null>(
    (maior, v) => (maior === null || Date.parse(v.vistaEm) > Date.parse(maior) ? v.vistaEm : maior),
    null,
  );
  const desde = agora.getTime() - DIAS_DE_DESTAQUE * 24 * 60 * 60 * 1000;
  return {
    vagas: daEmpresa.slice(0, VAGAS_POR_EMPRESA).map(({ id, titulo, nota, vistaEm, criadaEm, descricao }) => ({
      id,
      titulo,
      nota,
      vistaEm,
      criadaEm,
      destaque: meAvisar && Date.parse(criadaEm) >= desde && vagaDeTecnologia(titulo, descricao),
    })),
    totalDeVagas: daEmpresa.length,
    ultimaVagaVistaEm: ultima,
  };
}
