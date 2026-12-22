import type { ReactNode } from 'react';

type Props = {
  /** Vira o caption: diz ao leitor de tela o que a tabela mostra. */
  legenda: string;
  /** Esconde a legenda da tela quando um título logo acima já diz o mesmo. */
  legendaEscondida?: boolean;
  children: ReactNode;
};

/** Uma tabela de verdade (th com scope), com rolagem lateral própria no celular em vez de estourar a tela. */
export function Tabela({ legenda, legendaEscondida = false, children }: Props) {
  return (
    <div className="overflow-x-auto rounded-cartao border border-borda bg-superficie shadow-cartao">
      <table className="w-full border-collapse text-left text-sm [&_td]:border-t [&_td]:border-borda [&_td]:px-4 [&_td]:py-2.5 [&_th]:px-4 [&_th]:py-2.5 [&_th]:font-semibold [&_thead_th]:bg-superficie-suave [&_thead_th]:text-texto-suave [&_tbody_th]:border-t [&_tbody_th]:border-borda">
        <caption className={legendaEscondida ? 'sr-only' : 'px-4 pt-3 pb-2 text-left font-titulo text-lg font-semibold'}>{legenda}</caption>
        {children}
      </table>
    </div>
  );
}
