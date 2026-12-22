import type { ComponentPropsWithRef } from 'react';

export type VarianteDeBotao = 'principal' | 'secundario' | 'fantasma' | 'perigo' | 'link';
export type TamanhoDeBotao = 'pequeno' | 'medio';

const VARIANTES: Record<VarianteDeBotao, string> = {
  principal: 'bg-destaque text-destaque-texto hover:bg-destaque/88',
  secundario: 'border border-borda-forte bg-superficie text-texto hover:bg-superficie-suave',
  fantasma: 'text-destaque hover:bg-destaque-suave',
  perigo: 'border border-perigo bg-superficie text-perigo hover:bg-perigo-suave',
  link: 'font-medium text-destaque underline underline-offset-4 hover:decoration-2',
};

const TAMANHOS: Record<TamanhoDeBotao, string> = {
  pequeno: 'min-h-8 px-3 text-sm',
  medio: 'min-h-10 px-4.5 text-base',
};

type Estilo = { variante?: VarianteDeBotao | undefined; tamanho?: TamanhoDeBotao | undefined };

/** As classes do botão, para um link que precisa parecer botão (a, Link) sem deixar de ser link. */
export function estiloDeBotao({ variante = 'secundario', tamanho = 'medio' }: Estilo = {}): string {
  // Ação pequena no meio de um texto: parece link, mas é botão porque não muda de página.
  if (variante === 'link') return `cursor-pointer aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${VARIANTES.link}`;
  return [
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-pilula font-semibold whitespace-nowrap',
    'transition-colors aria-disabled:cursor-not-allowed aria-disabled:opacity-60',
    VARIANTES[variante],
    TAMANHOS[tamanho],
  ].join(' ');
}

type Props = ComponentPropsWithRef<'button'> & Estilo;

/** Ocupado é aria-disabled, não disabled: o botão continua no Tab e o leitor de tela diz por que não age. */
export function Botao({ variante, tamanho, className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${estiloDeBotao({ variante, tamanho })} ${className}`} {...props} />;
}
