import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type TomDoAviso = 'sucesso' | 'alerta' | 'perigo' | 'info';

const TONS: Record<TomDoAviso, { classes: string; icone: LucideIcon }> = {
  sucesso: { classes: 'bg-sucesso-suave text-sucesso', icone: CircleCheck },
  alerta: { classes: 'bg-alerta-suave text-alerta', icone: TriangleAlert },
  perigo: { classes: 'bg-perigo-suave text-perigo', icone: CircleAlert },
  info: { classes: 'bg-info-suave text-info', icone: Info },
};

type Props = {
  tom: TomDoAviso;
  children: ReactNode;
  /** Fixo no canto da tela, como um toast. Sem isso, fica no lugar em que aparece. */
  flutuante?: boolean;
  className?: string;
};

/**
 * Mensagem de resultado. Não some sozinha: quem lê devagar ou usa leitor de tela tem o tempo que precisar.
 * O aria-live fica em quem usa, numa região que já existe na tela antes de a mensagem aparecer.
 */
export function Aviso({ tom, children, flutuante = false, className = '' }: Props) {
  const { classes, icone: Icone } = TONS[tom];
  const posicao = flutuante ? 'fixed right-4 bottom-4 z-10 max-w-sm shadow-elevada' : '';
  return (
    <div className={`flex items-start gap-2.5 rounded-campo px-3.5 py-2.5 ${classes} ${posicao} ${className}`}>
      <Icone aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
