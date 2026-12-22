import { ChevronDown } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { estiloDeEntrada } from './Campo';

/** O select nativo, com a seta desenhada por cima: o teclado e o leitor de tela continuam os do navegador. */
export function Select({ className = estiloDeEntrada(), children, ...props }: ComponentPropsWithRef<'select'>) {
  return (
    <div className="relative">
      <select className={`cursor-pointer appearance-none pr-9 ${className}`} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-texto-suave"
      />
    </div>
  );
}
