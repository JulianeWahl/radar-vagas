import type { ReactNode } from 'react';

export type TomDoBadge = 'neutro' | 'destaque' | 'sucesso' | 'alerta' | 'perigo' | 'info';

const TONS: Record<TomDoBadge, string> = {
  neutro: 'border border-borda bg-superficie-suave text-texto-suave',
  destaque: 'bg-destaque-suave text-destaque',
  sucesso: 'bg-sucesso-suave text-sucesso',
  alerta: 'bg-alerta-suave text-alerta',
  perigo: 'bg-perigo-suave text-perigo',
  info: 'bg-info-suave text-info',
};

/** Uma etiqueta curta. O texto diz o que é; a cor só reforça. */
export function Badge({ tom = 'neutro', children }: { tom?: TomDoBadge; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-pilula px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONS[tom]}`}>
      {children}
    </span>
  );
}
