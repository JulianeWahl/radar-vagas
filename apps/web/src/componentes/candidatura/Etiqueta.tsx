import type { Status } from '@radar/contratos';
import { NOME_DO_STATUS } from '../rotulos';
import { Aviso } from '../ui/Aviso';
import { Badge, type TomDoBadge } from '../ui/Badge';

// Cor e texto juntos: o status nunca depende só da cor.
const TOM: Record<Status, TomDoBadge> = {
  autorizada: 'neutro',
  enviada: 'info',
  respondeu: 'destaque',
  teste: 'destaque',
  entrevista: 'destaque',
  oferta: 'sucesso',
  recusada: 'perigo',
  encerrada: 'neutro',
};

export function Etiqueta({ status }: { status: Status }) {
  return (
    <Badge tom={TOM[status]}>
      <span className="sr-only">Status: </span>
      {NOME_DO_STATUS[status]}
    </Badge>
  );
}

export function AvisoDeCobranca({ dias }: { dias: number }) {
  return (
    <Aviso tom="alerta" className="mt-3 text-sm">
      Sem novidade há {dias} dias: hora de cobrar.
    </Aviso>
  );
}
