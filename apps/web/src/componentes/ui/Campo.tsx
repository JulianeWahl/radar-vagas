import type { ReactNode } from 'react';

/** Borda forte (3:1 com o fundo) para o campo ser visto; vermelha quando tem erro. */
export function estiloDeEntrada(erro = false): string {
  return `block w-full rounded-campo border bg-superficie px-3 py-2 text-texto transition-colors placeholder:text-texto-suave hover:border-texto-suave ${erro ? 'border-perigo' : 'border-borda-forte'}`;
}

type Atributos = { id: string; name: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined; className: string };

type Props = {
  nome: string;
  rotulo: string;
  ajuda?: string;
  erro?: string | undefined;
  children: (atributos: Atributos) => ReactNode;
};

/** Rótulo, ajuda e erro ligados ao campo por id e aria-describedby. O campo em si (input, textarea, Select) vem de quem usa. */
export function Campo({ nome, rotulo, ajuda, erro, children }: Props) {
  const descricoes = [...(ajuda ? [`${nome}-ajuda`] : []), ...(erro ? [`${nome}-erro`] : [])];

  return (
    <div>
      <label htmlFor={nome} className="font-medium">
        {rotulo}
      </label>
      {ajuda && (
        <p id={`${nome}-ajuda`} className="text-sm text-texto-suave">
          {ajuda}
        </p>
      )}
      {children({
        id: nome,
        name: nome,
        'aria-invalid': erro !== undefined,
        'aria-describedby': descricoes.join(' ') || undefined,
        className: `mt-1 ${estiloDeEntrada(erro !== undefined)}`,
      })}
      {erro && (
        <p id={`${nome}-erro`} className="mt-1 text-sm text-perigo">
          {erro}
        </p>
      )}
    </div>
  );
}
