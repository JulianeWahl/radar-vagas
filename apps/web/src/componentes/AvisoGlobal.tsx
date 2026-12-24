import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Aviso, type TomDoAviso } from './ui/Aviso';

export type AvisoComDesfazer = {
  tom: TomDoAviso;
  texto: string;
  /** Mostra o botão Desfazer. */
  desfazer?: () => Promise<void>;
  /** Outro botão no aviso, como "Ver detalhes". */
  acao?: { texto: string; aoClicar: () => void };
  /** Leva o foco para o aviso: útil quando o botão clicado some da tela. */
  focar?: boolean;
};

const SEGUNDOS = 10;
const Contexto = createContext<((aviso: AvisoComDesfazer) => void) | null>(null);

/**
 * Um aviso por vez, no canto da tela, fora das páginas: continua visível quando o cartão que o criou some da fila.
 * Some sozinho depois de alguns segundos, mas o tempo para enquanto o mouse ou o foco estão nele.
 */
export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<(AvisoComDesfazer & { chave: number }) | null>(null);
  const [pausado, setPausado] = useState(false);
  const [desfazendo, setDesfazendo] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const contador = useRef(0);

  const mostrar = useCallback((novo: AvisoComDesfazer) => {
    contador.current += 1;
    setAviso({ ...novo, chave: contador.current });
  }, []);

  useEffect(() => {
    if (!aviso || pausado || desfazendo) return;
    const tempo = setTimeout(() => setAviso(null), SEGUNDOS * 1000);
    return () => clearTimeout(tempo);
  }, [aviso, pausado, desfazendo]);

  useEffect(() => {
    if (aviso?.focar) caixa.current?.querySelector<HTMLElement>('button')?.focus();
  }, [aviso]);

  async function desfazer(acao: () => Promise<void>) {
    if (desfazendo) return;
    setDesfazendo(true);
    try {
      await acao();
    } finally {
      setDesfazendo(false);
    }
  }

  return (
    <Contexto value={mostrar}>
      {children}
      <div
        ref={caixa}
        role="status"
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
        onFocus={() => setPausado(true)}
        onBlur={(evento) => {
          if (!evento.currentTarget.contains(evento.relatedTarget)) setPausado(false);
        }}
      >
        {aviso && (
          <Aviso key={aviso.chave} tom={aviso.tom} flutuante>
            <div className="flex items-start gap-3">
              <p>
                {aviso.texto}{' '}
                {aviso.desfazer && (
                  <button
                    type="button"
                    aria-disabled={desfazendo}
                    onClick={() => aviso.desfazer && void desfazer(aviso.desfazer)}
                    className="cursor-pointer font-semibold underline underline-offset-4"
                  >
                    {desfazendo ? 'Desfazendo...' : 'Desfazer'}
                  </button>
                )}
                {aviso.acao && (
                  <button type="button" onClick={aviso.acao.aoClicar} className="cursor-pointer font-semibold underline underline-offset-4">
                    {aviso.acao.texto}
                  </button>
                )}
              </p>
              <button type="button" aria-label="Fechar aviso" onClick={() => setAviso(null)} className="-mt-0.5 cursor-pointer rounded-campo p-0.5">
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          </Aviso>
        )}
      </div>
    </Contexto>
  );
}

export function useAvisoGlobal(): (aviso: AvisoComDesfazer) => void {
  const mostrar = useContext(Contexto);
  if (!mostrar) throw new Error('useAvisoGlobal precisa estar dentro de ProvedorDeAvisos.');
  return mostrar;
}
