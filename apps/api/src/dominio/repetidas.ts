import { normalizarLink } from './link';

export type VagaParaComparar = {
  id: number;
  titulo: string;
  empresa: string | null;
  url: string | null;
  urlCandidatura: string | null;
};

export type Relacao = {
  /** A vaga que entrou antes no radar e parece ser a mesma. */
  repetidaDeId: number | null;
  /** Igual para vagas da mesma empresa. */
  grupo: string;
};

/** Duas vagas parecem a mesma se têm o mesmo link, ou a mesma empresa e o mesmo título. */
export function relacionarVagas(vagas: VagaParaComparar[]): Map<number, Relacao> {
  const primeiraCom = new Map<string, number>();
  const empresaDa = new Map<number, string>();
  const originalDe = new Map<number, number>();

  for (const vaga of [...vagas].sort((a, b) => a.id - b.id)) {
    const empresa = normalizarEmpresa(vaga.empresa);
    const chaves = [vaga.url, vaga.urlCandidatura].flatMap((link) => (link ? [`link:${normalizarLink(link)}`] : []));
    const cargo = chaveDoCargo(vaga.empresa, vaga.titulo);
    if (cargo) chaves.push(`cargo:${cargo}`);

    const original = chaves.map((chave) => primeiraCom.get(chave)).find((id) => id !== undefined) ?? vaga.id;
    originalDe.set(vaga.id, original);
    for (const chave of chaves) if (!primeiraCom.has(chave)) primeiraCom.set(chave, original);
    if (empresa && !empresaDa.has(original)) empresaDa.set(original, empresa);
  }

  return new Map(
    vagas.map((vaga) => {
      const original = originalDe.get(vaga.id) ?? vaga.id;
      // Um anúncio sem empresa usa a que a cópia dele informa.
      const empresa = normalizarEmpresa(vaga.empresa) || empresaDa.get(original);
      return [vaga.id, { repetidaDeId: original === vaga.id ? null : original, grupo: empresa || `vaga ${original}` }];
    }),
  );
}

/** Mesma empresa e mesmo título dão a mesma chave. Sem empresa, não há chave: o título sozinho é comum demais. */
export function chaveDoCargo(empresa: string | null, titulo: string): string | null {
  const nome = normalizarEmpresa(empresa);
  return nome ? `${nome}|${normalizar(titulo)}` : null;
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\([ao]s?\)/g, '')
    .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
    .trim();
}

function normalizarEmpresa(empresa: string | null): string {
  return normalizar(empresa ?? '').replace(/(?: (?:ltda|s a|sa|eireli|me|inc|llc))+$/, '');
}
