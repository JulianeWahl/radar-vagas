import type { VagaResumo } from '@radar/contratos';
import { useId } from 'react';
import { Link } from 'react-router';
import { AcoesDaVaga } from './AcoesDaVaga';
import { DetalhesDaVaga, EmpresaEData, Nota } from './DetalhesDaVaga';

type Props = {
  vaga: VagaResumo;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  aoDesfazer: () => void;
};

export function CartaoVaga({ vaga, ...acoes }: Props) {
  const id = useId();
  return (
    <article aria-labelledby={id} className="rounded-campo border border-borda bg-superficie p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-semibold wrap-anywhere">
            <Link to={`/vagas/${vaga.id}`} className="text-destaque underline underline-offset-4">
              {vaga.titulo}
            </Link>
          </h2>
          <EmpresaEData vaga={vaga} />
        </div>
        <Nota vaga={vaga} />
      </div>
      <DetalhesDaVaga vaga={vaga} />
      <AcoesDaVaga vaga={vaga} {...acoes} />
    </article>
  );
}
