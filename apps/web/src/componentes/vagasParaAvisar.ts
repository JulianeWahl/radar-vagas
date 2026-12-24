import type { EmpresaNaLista, VagaDaEmpresa } from '@radar/contratos';

export const CHAVE_DAS_AVISADAS = 'radar:vagas-avisadas';
/** Guarda no máximo estes ids: o bastante para não repetir aviso, sem crescer para sempre. */
const MAXIMO_GUARDADO = 500;

export type VagaEmDestaque = { empresa: string; vaga: VagaDaEmpresa };

/** As vagas novas de tecnologia das empresas com "Me avisar", da mais nova para a mais antiga. */
export function vagasEmDestaque(empresas: EmpresaNaLista[]): VagaEmDestaque[] {
  return empresas
    .filter((e) => e.meAvisar)
    .flatMap((e) => e.vagas.filter((v) => v.destaque).map((vaga) => ({ empresa: e.empresa, vaga })))
    .sort((a, b) => Date.parse(b.vaga.criadaEm) - Date.parse(a.vaga.criadaEm));
}

/**
 * Quais vagas em destaque ainda não viraram aviso do navegador. Na primeira vez (nada guardado), nenhuma:
 * as que já estavam lá ficam só em destaque, e o aviso vale para as que chegarem depois.
 */
export function novasParaAvisar(destaques: VagaEmDestaque[], guardado: string | null): { novas: VagaEmDestaque[]; guardar: string } {
  const ids = destaques.map((d) => d.vaga.id);
  let avisadas: number[] | null = null;
  try {
    const lido: unknown = guardado === null ? null : JSON.parse(guardado);
    if (Array.isArray(lido)) avisadas = lido.filter((id): id is number => typeof id === 'number');
  } catch {
    avisadas = null;
  }
  const novas = avisadas === null ? [] : destaques.filter((d) => !avisadas.includes(d.vaga.id));
  const juntas = [...new Set([...ids, ...(avisadas ?? [])])].slice(0, MAXIMO_GUARDADO);
  return { novas, guardar: JSON.stringify(juntas) };
}

/** Texto do aviso do navegador. */
export function textoDoAviso(novas: VagaEmDestaque[]): { titulo: string; corpo: string } {
  const [primeira] = novas;
  if (novas.length === 1 && primeira) return { titulo: `Vaga nova na ${primeira.empresa}`, corpo: primeira.vaga.titulo };
  const empresas = [...new Set(novas.map((n) => n.empresa))];
  return { titulo: `${novas.length} vagas novas em empresas que você marcou`, corpo: empresas.join(', ') };
}
