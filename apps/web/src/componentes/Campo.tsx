import type { ReactNode } from 'react';

type Atributos = { id: string; name: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined; className: string };

type Props = {
  nome: string;
  rotulo: string;
  ajuda?: string;
  erro?: string | undefined;
  children: (atributos: Atributos) => ReactNode;
};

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
        className: `mt-1 block w-full rounded-campo border bg-superficie px-3 py-2 ${erro ? 'border-perigo' : 'border-borda-forte'}`,
      })}
      {erro && (
        <p id={`${nome}-erro`} className="mt-1 text-sm text-perigo">
          {erro}
        </p>
      )}
    </div>
  );
}
