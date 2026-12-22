import type { CopiaRespostas } from '@radar/contratos';

// Endereço simples, sem espaço nem caractere que mude o sentido do link.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

type Dados = { cargo: string; descricao: string; respostas: CopiaRespostas };

/** O primeiro e-mail do anúncio, se houver. */
export function emailDoAnuncio(descricao: string): string | null {
  return EMAIL.exec(descricao)?.[0] ?? null;
}

/**
 * Monta o link mailto com assunto e texto. O PDF não vai junto: mailto não anexa arquivo,
 * e o radar não envia nada. Você anexa e envia pelo seu e-mail.
 */
export function montarEmail({ cargo, descricao, respostas }: Dados): string {
  const para = emailDoAnuncio(descricao) ?? '';
  const assunto = respostas.idioma === 'en' ? `Application: ${cargo}` : `Candidatura: ${cargo}`;
  const apresentacao = respostas.respostas.find((r) => r.pergunta === 'apresentacao' && r.texto)?.texto;
  const texto =
    apresentacao ??
    respostas.respostas
      .filter((r) => r.texto)
      .map((r) => `${r.titulo}\n${r.texto}`)
      .join('\n\n');
  return `mailto:${para}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(texto)}`;
}
