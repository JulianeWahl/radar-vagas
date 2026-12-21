export type FormatoCurriculo = 'pdf' | 'docx';

/** Lê o conteúdo: a extensão e o tipo informado pelo navegador podem mentir. */
export function detectarFormato(conteudo: Buffer): FormatoCurriculo | null {
  if (conteudo.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  // Um DOCX é um ZIP, e os nomes dos arquivos dentro do ZIP não são comprimidos.
  const ehZip = conteudo.subarray(0, 4).equals(Buffer.from('PK\u0003\u0004', 'latin1'));
  return ehZip && conteudo.includes('word/document.xml') ? 'docx' : null;
}
