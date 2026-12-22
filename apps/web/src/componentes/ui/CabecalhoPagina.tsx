import type { ReactNode } from 'react';

type Props = {
  titulo: ReactNode;
  /** Uma linha logo abaixo do título. */
  descricao?: ReactNode;
  /** Botões ou a nota, à direita no computador e embaixo no celular. */
  acoes?: ReactNode;
  /** Acima do título, como o link de voltar. */
  antes?: ReactNode;
  /** Mais conteúdo do cabeçalho, embaixo da descrição. */
  children?: ReactNode;
  /** Só a tela Design System usa outro nível, para não ter dois h1. */
  nivel?: 1 | 3;
};

/** O h1 da tela: toda tela tem um, e com o mesmo tamanho. */
export function CabecalhoPagina({ titulo, descricao, acoes, antes, children, nivel = 1 }: Props) {
  const Titulo = nivel === 1 ? 'h1' : 'h3';
  return (
    <div className="mb-6">
      {antes && <div className="mb-3">{antes}</div>}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1 basis-80">
          <Titulo className="text-2xl font-semibold wrap-anywhere sm:text-3xl">{titulo}</Titulo>
          {descricao && <div className="mt-1 text-texto-suave">{descricao}</div>}
          {children}
        </div>
        {acoes && <div className="shrink-0">{acoes}</div>}
      </div>
    </div>
  );
}
