import { z } from 'zod';
import { esquemaBuscaRapida } from './buscas';

export const esquemaNivelIdioma = z.enum(['basico', 'intermediario', 'avancado', 'fluente', 'nativo']);
export type NivelIdioma = z.infer<typeof esquemaNivelIdioma>;

export const esquemaGrupoHabilidade = z.enum(['principal', 'complementar', 'basica']);
export type GrupoHabilidade = z.infer<typeof esquemaGrupoHabilidade>;

/** Projeto pessoal tem tipo próprio para nunca ser descrito como emprego. */
export const esquemaTipoExperiencia = z.enum(['emprego', 'projeto_independente', 'projeto_pessoal', 'curso']);
export type TipoExperiencia = z.infer<typeof esquemaTipoExperiencia>;

/** Idioma das respostas e dos currículos. */
export const esquemaIdiomaTexto = z.enum(['pt', 'en']);
export type IdiomaTexto = z.infer<typeof esquemaIdiomaTexto>;

/** Grupos de vaga afirmativa. A usuária marca no perfil os que se aplicam a ela. */
export const esquemaGrupoAfirmativo = z.enum(['mulheres', 'pessoas_negras', 'pcd', 'lgbtqia', 'indigenas', 'mais_de_50']);
export type GrupoAfirmativo = z.infer<typeof esquemaGrupoAfirmativo>;

export const NOME_DO_GRUPO_AFIRMATIVO: Record<GrupoAfirmativo, string> = {
  mulheres: 'mulheres',
  pessoas_negras: 'pessoas negras',
  pcd: 'pessoas com deficiência',
  lgbtqia: 'pessoas LGBTQIA+',
  indigenas: 'pessoas indígenas',
  mais_de_50: 'pessoas com 50 anos ou mais',
};

const nomeCurto = z.string().trim().min(1, 'Preencha este campo.').max(100, 'Use até 100 caracteres.');

// Campo vazio vira null: "não informado" tem um valor só.
const opcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, `Use até ${maximo} caracteres.`)
    .nullish()
    .transform((texto) => texto || null);

const linkOpcional = opcional(500).pipe(
  z.url({ protocol: /^https?$/, error: 'Use o link completo, começando com https://.' }).nullable(),
);
const mesOpcional = opcional(7).pipe(
  z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use ano e mês, como 2026-10.')
    .nullable(),
);

export const esquemaExperiencia = z.object({
  tipo: esquemaTipoExperiencia,
  nome: nomeCurto,
  papelPt: opcional(100),
  papelEn: opcional(100),
  inicio: mesOpcional,
  /** Null com início preenchido quer dizer "até hoje". */
  fim: mesOpcional,
  descricaoPt: opcional(1000),
  descricaoEn: opcional(1000),
  /** Nomes de habilidades do perfil. */
  habilidades: z.array(nomeCurto).default([]),
});
export type Experiencia = z.infer<typeof esquemaExperiencia>;

/** A lista com que o campo começa. */
export const CIDADES_DE_INTERESSE_PADRAO = ['Curitiba', 'Canoinhas', 'Três Barras', 'Mafra', 'Porto União', 'União da Vitória'] as const;

export const esquemaPerfil = z
  .object({
    nome: nomeCurto,
    email: opcional(200).pipe(z.email('Confira o e-mail.').nullable()),
    telefone: opcional(40),
    cidade: opcional(100),
    linkedin: linkOpcional,
    github: linkOpcional,
    portfolio: linkOpcional,

    /** Anos completos. Null quando não informado: o sistema nunca estima. */
    anosExperiencia: z
      .number('Use um número.')
      .int('Use anos completos.')
      .min(0, 'Use zero ou mais.')
      .max(60, 'Confira o número.')
      .nullable(),
    /** Com o curso concluído, estágio que exige matrícula deixa de servir. */
    cursoConcluido: z.boolean().default(false),
    /** No desempate do Top 10 (mesma nota), a vaga no Brasil vem antes. A nota não muda. */
    priorizarBrasil: z.boolean().default(false),
    /** Os botões de Buscas rápidas do Top 10. Null enquanto você não mexeu: valem as buscas padrão. */
    buscasRapidas: z.array(esquemaBuscaRapida).max(40, 'Use até 40 buscas.').nullable().default(null),
    /** Lugares em que uma vaga presencial não exige mudança. */
    cidadesProximas: z.array(nomeCurto).default([]),
    /** Vaga híbrida ou presencial numa destas cidades ganha bônus na nota, mesmo que exija mudança. */
    cidadesDeInteresse: z.array(nomeCurto).max(30, 'Use até 30 cidades.').default([...CIDADES_DE_INTERESSE_PADRAO]),
    /** Fica só no banco local, como o resto do perfil. */
    gruposAfirmativos: z.array(esquemaGrupoAfirmativo).default([]),

    apresentacaoPt: opcional(2000),
    apresentacaoEn: opcional(2000),
    pretensaoPt: opcional(300),
    pretensaoEn: opcional(300),
    disponibilidadePt: opcional(300),
    disponibilidadeEn: opcional(300),
    modeloTrabalhoPt: opcional(500),
    modeloTrabalhoEn: opcional(500),

    habilidades: z
      .array(
        z.object({
          nome: nomeCurto,
          sinonimos: z.array(nomeCurto).default([]),
          grupo: esquemaGrupoHabilidade,
          /** Tecnologia com que a usuária quer trabalhar: vaga centrada nela ganha pontos. */
          foco: z.boolean().default(false),
        }),
      )
      .max(100, 'Use até 100 habilidades.'),
    idiomas: z.array(z.object({ nome: nomeCurto, nivel: esquemaNivelIdioma })).max(20, 'Use até 20 idiomas.'),
    experiencias: z.array(esquemaExperiencia).max(50, 'Use até 50 experiências.').default([]),
  })
  .superRefine((perfil, contexto) => {
    const recusar = (path: (string | number)[], message: string) =>
      contexto.addIssue({ code: 'custom', path, message });

    for (const lista of ['habilidades', 'idiomas'] as const) {
      const vistos = new Set<string>();
      perfil[lista].forEach(({ nome }, i) => {
        if (vistos.has(nome.toLowerCase())) recusar([lista, i, 'nome'], 'Este nome já está na lista.');
        vistos.add(nome.toLowerCase());
      });
    }

    const nomes = new Set(perfil.habilidades.map((h) => h.nome));
    perfil.experiencias.forEach(({ inicio, fim, habilidades }, i) => {
      const fora = habilidades.find((nome) => !nomes.has(nome));
      if (fora) recusar(['experiencias', i, 'habilidades'], `"${fora}" não está nas suas habilidades.`);
      if (fim && !inicio) recusar(['experiencias', i, 'inicio'], 'Informe também o início.');
      if (fim && inicio && fim < inicio) recusar(['experiencias', i, 'fim'], 'O fim vem antes do início.');
    });
  });

export type Perfil = z.infer<typeof esquemaPerfil>;

/** Null enquanto ela não preencheu. */
export const esquemaRespostaPerfil = z.object({ perfil: esquemaPerfil.nullable() });

export const esquemaPerfilSalvo = z.object({
  perfil: esquemaPerfil,
  /** Quantas vagas mudaram de nota. */
  notasMudadas: z.number().int(),
});
export type PerfilSalvo = z.infer<typeof esquemaPerfilSalvo>;
