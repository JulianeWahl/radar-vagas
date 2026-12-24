import { useQuery } from '@tanstack/react-query';
import { BellRing } from 'lucide-react';
import { Link } from 'react-router';
import { listarEmpresas } from '../api/empresas';
import { DEMO } from '../demo/modo';
import { vagasEmDestaque } from './vagasParaAvisar';
import { formatarData } from './rotulos';

/** As vagas novas de tecnologia das empresas com "Me avisar". Some quando não há nenhuma. */
export function VagasEmDestaque({ className = '' }: { className?: string }) {
  const empresas = useQuery({ queryKey: ['empresas'], queryFn: listarEmpresas, enabled: !DEMO });
  const destaques = empresas.data ? vagasEmDestaque(empresas.data) : [];
  if (destaques.length === 0) return null;
  return (
    <section aria-labelledby="vagas-em-destaque" className={`rounded-cartao border border-destaque bg-destaque-suave p-4 ${className}`}>
      <h2 id="vagas-em-destaque" className="flex items-center gap-2 font-semibold text-destaque">
        <BellRing aria-hidden="true" className="size-4" />
        Vagas novas nas empresas que você marcou
      </h2>
      <ul className="mt-2 space-y-1 text-sm">
        {destaques.map(({ empresa, vaga }) => (
          <li key={vaga.id}>
            <Link to={`/vagas/${vaga.id}`} className="font-medium text-destaque underline underline-offset-4">
              {vaga.titulo}
            </Link>{' '}
            <span className="text-texto-suave">
              · {empresa} · entrou em {formatarData(vaga.criadaEm)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
