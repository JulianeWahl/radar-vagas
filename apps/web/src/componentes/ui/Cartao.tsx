import type { ComponentPropsWithoutRef } from 'react';

type Props = ComponentPropsWithoutRef<'div'> & {
  /** A tag certa para o conteúdo: article para uma vaga, section para um bloco com título. */
  como?: 'div' | 'article' | 'section';
};

export function Cartao({ como: Tag = 'div', className = '', ...props }: Props) {
  return <Tag className={`rounded-cartao border border-borda bg-superficie p-5 shadow-cartao ${className}`} {...props} />;
}
