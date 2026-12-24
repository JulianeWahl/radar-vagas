import type { Coleta } from '@radar/contratos';
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ultimasColetas } from '../api/vagas';
import { DEMO } from '../demo/modo';
import { useAvisoGlobal } from './AvisoGlobal';
import { coletasDepoisDe, descreverColeta, ordenarColetas, resumoDaColeta } from './resumoDaColeta';
import { Botao } from './ui/Botao';
import { Modal } from './ui/Modal';

type Contexto = {
  /** Atualiza as telas abertas e mostra o aviso curto, com "Ver detalhes". */
  mostrarColeta: (coletas: Coleta[]) => void;
  /** Abre o resumo por fonte. */
  verDetalhes: (coletas: Coleta[]) => void;
};

/** A busca pelo botão usa esta chave, para a conferência automática esperar por ela. */
export const CHAVE_DA_BUSCA = ['buscar-vagas'];

const ContextoDaColeta = createContext<Contexto | null>(null);

/** Fica no Layout: o resultado de uma busca, pelo botão ou automática, aparece em qualquer tela. */
export function ProvedorDeColetas({ children }: { children: ReactNode }) {
  const avisar = useAvisoGlobal();
  const cliente = useQueryClient();
  const [detalhes, setDetalhes] = useState<Coleta[] | null>(null);
  // A coleta mais recente que esta tela já conhece: o que terminar depois dela veio da coleta automática.
  const vistaAte = useRef<string | null>(null);

  const mostrar = useCallback(
    (coletas: Coleta[], automatica: boolean) => {
      vistaAte.current = coletasDepoisDe(coletas, vistaAte.current).ate;
      // A fila, o Top 10, as empresas e a tela Sistema buscam de novo o que mostram.
      void cliente.invalidateQueries();
      const resumo = resumoDaColeta(coletas);
      avisar({
        tom: resumo.tom,
        texto: automatica ? `Busca automática: ${resumo.texto}` : resumo.texto,
        acao: { texto: 'Ver detalhes', aoClicar: () => setDetalhes(coletas) },
      });
    },
    [avisar, cliente],
  );
  const mostrarColeta = useCallback((coletas: Coleta[]) => mostrar(coletas, false), [mostrar]);

  // Confere a cada minuto, só com a aba visível (e ao voltar para ela), se a coleta automática trouxe vagas novas.
  const ultimas = useQuery({ queryKey: ['coletas'], queryFn: ultimasColetas, enabled: !DEMO, refetchInterval: 60_000 });
  // Durante uma busca pelo botão, o resultado dela é que vai virar o aviso, sem "Busca automática".
  const buscandoPeloBotao = useIsMutating({ mutationKey: CHAVE_DA_BUSCA }) > 0;
  useEffect(() => {
    if (!ultimas.data || buscandoPeloBotao) return;
    const { novas, ate } = coletasDepoisDe(ultimas.data.coletas, vistaAte.current);
    vistaAte.current = ate;
    if (novas.some((c) => c.novas > 0)) mostrar(novas, true);
  }, [ultimas.data, buscandoPeloBotao, mostrar]);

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
