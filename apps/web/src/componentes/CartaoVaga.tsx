import type { VagaResumo } from '@radar/contratos';
import { useId } from 'react';
import { Link } from 'react-router';
import { AcoesDaVaga } from './AcoesDaVaga';
import { DetalhesDaVaga, EmpresaEData, Nota } from './DetalhesDaVaga';
import { Cartao } from './ui/Cartao';

type Props = {
  vaga: VagaResumo;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  aoDesfazer: () => void;
};

export function CartaoVaga({ vaga, ...acoes }: Props) {
  const id = useId();
  return (
    <Cartao como="article" aria-labelledby={id}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id} className="text-xl font-semibold wrap-anywhere">
            <Link
              to={`/vagas/${vaga.id}`}
              className="underline decoration-borda-forte decoration-1 underline-offset-4 transition-colors hover:text-destaque hover:decoration-destaque"
            >
              {vaga.titulo}
            </Link>
          </h2>
          <EmpresaEData vaga={vaga} />
        </div>
        <Nota vaga={vaga} />
      </div>
      <DetalhesDaVaga vaga={vaga} />
      <AcoesDaVaga vaga={vaga} {...acoes} />
    </Cartao>
  );
}
