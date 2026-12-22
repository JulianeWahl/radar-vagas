import type { VagaResumo } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { listarVagas } from '../api/vagas';
import { CartaoVaga } from './CartaoVaga';
import { ChevronDown } from 'lucide-react';
import { mensagemDoErro } from './mensagemDoErro';
import { Botao } from './ui/Botao';

type Props = {
  vaga: VagaResumo;
  filtros: string;
  ocupada: boolean;
  /** Motivo null devolve a vaga à fila. */
  aoDecidir: (vaga: VagaResumo, motivo: string | null) => void;
};

/** A melhor vaga de uma empresa e, quando a usuária pede, as outras. */
export function GrupoDeVagas({ vaga, filtros, ocupada, aoDecidir }: Props) {
  const [aberto, setAberto] = useState(false);
  const consulta = new URLSearchParams(filtros);
  consulta.set('grupo', vaga.grupo);
  const grupo = useQuery({
    queryKey: ['vagas', consulta.toString()],
    queryFn: () => listarVagas(consulta.toString()),
    enabled: aberto,
  });
  const outras = grupo.data?.itens.filter((v) => v.id !== vaga.id) ?? [];
  const cartao = (v: VagaResumo) => (
    <CartaoVaga
      vaga={v}
      ocupada={ocupada}
      aoPular={(motivo) => aoDecidir(v, motivo)}
      aoDesfazer={() => aoDecidir(v, null)}
    />
  );

  return (
    <>
      {cartao(vaga)}
      {vaga.maisNoGrupo > 0 && (
        <div className="mt-2 ml-5 border-l-2 border-borda pl-4">
          <Botao variante="fantasma" tamanho="pequeno" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
            <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${aberto ? 'rotate-180' : ''}`} />
            {aberto ? 'Esconder as outras' : `Ver mais ${vaga.maisNoGrupo}`} desta empresa
            {vaga.empresa && <span className="sr-only">, {vaga.empresa}</span>}
          </Botao>
          <div aria-live="polite">
            {aberto && grupo.isPending && <p className="mt-2">Carregando...</p>}
            {aberto && grupo.isError && <p className="mt-2 text-perigo">{mensagemDoErro(grupo.error)}</p>}
          </div>
          {aberto && outras.length > 0 && (
            <ul className="mt-3 grid gap-4">
              {outras.map((v) => (
                <li key={v.id}>{cartao(v)}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
