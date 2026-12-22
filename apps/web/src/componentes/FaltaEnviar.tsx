import { useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { Link } from 'react-router';
import { listarCandidaturas } from '../api/candidaturas';
import { mensagemDoErro } from './mensagemDoErro';
import { tempoDesde } from './rotulos';
import { Aviso } from './ui/Aviso';

/** Autorizadas e ainda sem o clique em Enviei, para nenhuma ficar esquecida. */
export function FaltaEnviar() {
  const consulta = useQuery({
    queryKey: ['candidaturas', 'falta-enviar'],
    queryFn: () => listarCandidaturas(new URLSearchParams({ status: 'autorizada' })),
  });
  if (consulta.isError) {
    return (
      <Aviso tom="perigo" className="mb-6">
        {mensagemDoErro(consulta.error)}
      </Aviso>
    );
  }
  const itens = consulta.data?.itens ?? [];
  if (itens.length === 0) return null;

  return (
    <section aria-labelledby="falta-enviar" className="mb-8 rounded-cartao border border-alerta/40 bg-alerta-suave p-4">
      <h2 id="falta-enviar" className="flex items-center gap-2 text-lg font-semibold text-alerta">
        <Send aria-hidden="true" className="size-4.5" />
        Falta enviar ({itens.length})
      </h2>
      <p className="text-sm">Você autorizou, mas ainda não clicou em Enviei.</p>
      <ul className="mt-2 grid gap-1.5">
        {itens.map((c) => (
          <li key={c.id}>
            <Link to={`/candidaturas/${c.id}`} className="font-medium text-destaque underline underline-offset-4 wrap-anywhere">
              {c.cargo}
            </Link>
            {c.empresa && `, ${c.empresa}`}. Autorizada {tempoDesde(c.autorizadaEm)}.
          </li>
        ))}
      </ul>
    </section>
  );
}
