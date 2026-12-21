import type { Status } from '@radar/contratos';
import { NOME_DO_STATUS } from '../rotulos';

// Cor e texto juntos: o status nunca depende só da cor.
const COR: Record<Status, string> = {
  autorizada: 'border-borda text-texto',
  enviada: 'border-destaque text-destaque',
  respondeu: 'border-destaque text-destaque',
  teste: 'border-destaque text-destaque',
  entrevista: 'border-destaque text-destaque',
  oferta: 'border-sucesso text-sucesso',
  recusada: 'border-perigo text-perigo',
};

export function Etiqueta({ status }: { status: Status }) {
  return (
    <span className={`shrink-0 rounded-campo border px-2 py-0.5 text-sm font-medium ${COR[status]}`}>
      <span className="sr-only">Status: </span>
      {NOME_DO_STATUS[status]}
    </span>
  );
}

export function AvisoDeCobranca({ dias }: { dias: number }) {
  return <p className="mt-2 border-l-4 border-alerta pl-3 text-sm">Sem novidade há {dias} dias: hora de cobrar.</p>;
}
