import type { Evento } from '@radar/contratos';
import { formatarData, NOME_DO_STATUS } from '../rotulos';

function descrever(evento: Evento): string {
  if (evento.tipo === 'cobranca') return 'Cobrança';
  if (!evento.paraStatus) return 'Mudança de status';
  const para = NOME_DO_STATUS[evento.paraStatus];
  return evento.deStatus ? `${para} (antes: ${NOME_DO_STATUS[evento.deStatus].toLowerCase()})` : para;
}

export function LinhaDoTempo({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="mt-3 grid gap-3 border-l-2 border-borda pl-4">
      {eventos.map((evento) => (
        <li key={evento.id}>
          <p>
            <time dateTime={evento.ocorridoEm} className="font-medium">
              {formatarData(evento.ocorridoEm)}
            </time>
            : {descrever(evento)}
          </p>
          {evento.observacao && <p className="text-sm text-texto-suave wrap-anywhere">{evento.observacao}</p>}
        </li>
      ))}
    </ol>
  );
}
