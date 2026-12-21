import { convert } from 'html-to-text';

export function limparTexto(texto: string): string {
  return (
    texto
      .replace(/\r\n?/g, '\n')
      // Caracteres de controle: o PostgreSQL recusa o \0, e os outros não aparecem na tela.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

export function htmlParaTexto(html: string): string {
  return limparTexto(
    convert(html, {
      wordwrap: false,
      selectors: [
        { selector: 'a', options: { hideLinkHrefIfSameAsText: true, linkBrackets: ['(', ')'] } },
        { selector: 'img', format: 'skip' },
        { selector: 'ul', options: { itemPrefix: '- ' } },
        ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((selector) => ({ selector, options: { uppercase: false } })),
      ],
    }),
  );
}
