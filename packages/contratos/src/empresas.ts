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
});

export const esquemaEmpresas = z.array(esquemaEmpresa).max(500);

export type Empresa = z.infer<typeof esquemaEmpresa>;

/** Como a tela mostra cada empresa: com as candidaturas feitas para ela. */
export const esquemaEmpresaNaLista = esquemaEmpresa.extend({
  candidaturas: z.number().int().min(0),
  ultimaCandidatura: z.iso.datetime().nullable(),
});
export const esquemaListaEmpresas = z.array(esquemaEmpresaNaLista);
export type EmpresaNaLista = z.infer<typeof esquemaEmpresaNaLista>;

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
