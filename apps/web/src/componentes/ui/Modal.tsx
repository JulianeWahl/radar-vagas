import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Botao } from './Botao';

type Props = {
  aberto: boolean;
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
  /** Botões do rodapé. */
  acoes?: ReactNode;
};

/**
 * Usa o <dialog> do navegador com showModal(): ele prende o foco dentro, fecha com Esc e devolve o foco
 * a quem abriu. Fazer isso à mão é onde os modais costumam errar.
 */
export function Modal({ aberto, titulo, aoFechar, children, acoes }: Props) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (aberto && !elemento.open) elemento.showModal();
    if (!aberto && elemento.open) elemento.close();
  }, [aberto]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={`${id}-titulo`}
      onClose={aoFechar}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-cartao border border-borda bg-superficie p-0 text-texto shadow-elevada backdrop:bg-texto/45"
    >
      <div className="flex items-start justify-between gap-4 px-5 pt-5">
        <h2 id={`${id}-titulo`} className="text-xl font-semibold">
          {titulo}
        </h2>
        <Botao variante="fantasma" tamanho="pequeno" aria-label="Fechar" onClick={aoFechar} className="-mt-1 -mr-2 px-2">
          <X aria-hidden="true" className="size-5" />
        </Botao>
      </div>
      <div className="px-5 pt-3 pb-5">{children}</div>
      {acoes && <div className="flex flex-wrap justify-end gap-2.5 border-t border-borda px-5 py-4">{acoes}</div>}
    </dialog>
  );
}
