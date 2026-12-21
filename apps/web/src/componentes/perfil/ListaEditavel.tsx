import { useRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { botaoSecundario } from '../estilos';

type Props<T> = {
  /** Também é o começo do id dos campos: "habilidades.0.nome". */
  nome: string;
  titulo: string;
  ajuda: string;
  vazio: string;
  textoDoBotao: string;
  itens: T[];
  criar: () => T;
  aoMudar: (itens: T[]) => void;
  children: (item: T, id: string, mudar: (parte: Partial<T>) => void) => ReactNode;
};

export function ListaEditavel<T extends { chave: string; nome: string }>(props: Props<T>) {
  const { nome, titulo, ajuda, vazio, textoDoBotao, itens, criar, aoMudar, children } = props;
  const botao = useRef<HTMLButtonElement>(null);

  function adicionar() {
    // O campo precisa existir na página antes de receber o foco.
    flushSync(() => aoMudar([...itens, criar()]));
    document.getElementById(`${nome}.${itens.length}.nome`)?.focus();
  }

  function remover(chave: string) {
    aoMudar(itens.filter((item) => item.chave !== chave));
    botao.current?.focus();
  }

  return (
    <section aria-labelledby={`titulo-${nome}`}>
      <h2 id={`titulo-${nome}`} className="text-lg font-semibold">
        {titulo}
      </h2>
      <p className="text-sm text-texto-suave">{ajuda}</p>
      {itens.length === 0 && <p className="mt-3">{vazio}</p>}
      <ul className="mt-3 grid gap-3">
        {itens.map((item, i) => (
          <li key={item.chave}>
            <fieldset className="grid min-w-0 gap-3 rounded-campo border border-borda bg-superficie p-4">
              <legend className="sr-only">{item.nome || `Item ${i + 1}, sem nome`}</legend>
              {children(item, `${nome}.${i}`, (parte) =>
                aoMudar(itens.map((outro) => (outro.chave === item.chave ? { ...outro, ...parte } : outro))),
              )}
              <button
                type="button"
                onClick={() => remover(item.chave)}
                className="cursor-pointer justify-self-start text-sm text-perigo underline"
              >
                Remover<span className="sr-only"> {item.nome || `item ${i + 1}`}</span>
              </button>
            </fieldset>
          </li>
        ))}
      </ul>
      <button ref={botao} type="button" onClick={adicionar} className={`mt-3 ${botaoSecundario}`}>
        {textoDoBotao}
      </button>
    </section>
  );
}
