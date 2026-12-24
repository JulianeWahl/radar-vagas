import type { Coleta } from '@radar/contratos';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAvisoGlobal } from './AvisoGlobal';
import { descreverColeta, ordenarColetas, resumoDaColeta } from './resumoDaColeta';
import { Botao } from './ui/Botao';
import { Modal } from './ui/Modal';

type Contexto = {
  /** Atualiza as telas abertas e mostra o aviso curto, com "Ver detalhes". */
  mostrarColeta: (coletas: Coleta[]) => void;
  /** Abre o resumo por fonte. */
  verDetalhes: (coletas: Coleta[]) => void;
};

const ContextoDaColeta = createContext<Contexto | null>(null);

/** Fica no Layout: o resultado de uma busca, pelo botão ou automática, aparece em qualquer tela. */
export function ProvedorDeColetas({ children }: { children: ReactNode }) {
  const avisar = useAvisoGlobal();
  const cliente = useQueryClient();
  const [detalhes, setDetalhes] = useState<Coleta[] | null>(null);

  const mostrarColeta = useCallback(
    (coletas: Coleta[]) => {
      // A fila, o Top 10, as empresas e a tela Sistema buscam de novo o que mostram.
      void cliente.invalidateQueries();
      avisar({ ...resumoDaColeta(coletas), acao: { texto: 'Ver detalhes', aoClicar: () => setDetalhes(coletas) } });
    },
    [avisar, cliente],
  );

  return (
    <ContextoDaColeta value={{ mostrarColeta, verDetalhes: setDetalhes }}>
      {children}
      <Modal
        aberto={detalhes !== null}
        titulo="Resultado da busca"
        aoFechar={() => setDetalhes(null)}
        acoes={
          <Botao variante="secundario" onClick={() => setDetalhes(null)}>
            Fechar
          </Botao>
        }
      >
        {detalhes && (
          <>
            <p className="text-texto-suave">{resumoDaColeta(detalhes).texto}</p>
            <ul className="mt-3 max-h-[50vh] space-y-1.5 overflow-y-auto text-sm">
              {ordenarColetas(detalhes).map((c) => (
                <li
                  key={c.fonte}
                  className={
                    c.resultado === 'falha' ? 'text-perigo' : c.aviso ? 'text-alerta' : c.novas > 0 ? 'text-texto' : 'text-texto-suave'
                  }
                >
                  {descreverColeta(c)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              <Link to="/sistema" onClick={() => setDetalhes(null)} className="text-destaque underline">
                Ver a situação das fontes na tela Sistema
              </Link>
            </p>
          </>
        )}
      </Modal>
    </ContextoDaColeta>
  );
}

export function useResultadoDaColeta(): Contexto {
  const contexto = useContext(ContextoDaColeta);
  if (!contexto) throw new Error('useResultadoDaColeta precisa estar dentro de ProvedorDeColetas.');
  return contexto;
}
