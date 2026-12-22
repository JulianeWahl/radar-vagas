import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type Props = {
  icone: LucideIcon;
  titulo: string;
  children?: ReactNode;
  /** Um botão ou link com o próximo passo. */
  acao?: ReactNode;
};

/** Lista vazia: diz por que está vazia e o que fazer, em vez de deixar um buraco na tela. */
export function EstadoVazio({ icone: Icone, titulo, children, acao }: Props) {
  return (
    <div className="flex flex-col items-center rounded-cartao border border-dashed border-borda-forte px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-pilula bg-destaque-suave text-destaque">
        <Icone aria-hidden="true" className="size-6" />
      </span>
      <p className="mt-3 font-titulo text-lg font-semibold">{titulo}</p>
      {children && <div className="mt-1 max-w-prose text-texto-suave">{children}</div>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}
