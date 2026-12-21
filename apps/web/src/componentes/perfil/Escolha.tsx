import { Campo } from '../Campo';

type Props<T extends string> = {
  id: string;
  rotulo: string;
  opcoes: Record<T, string>;
  valor: T;
  aoMudar: (valor: T) => void;
};

export function Escolha<T extends string>({ id, rotulo, opcoes, valor, aoMudar }: Props<T>) {
  const valores = Object.keys(opcoes) as T[];
  return (
    <Campo nome={id} rotulo={rotulo}>
      {(atributos) => (
        <select
          {...atributos}
          value={valor}
          onChange={(evento) => {
            const novo = valores.find((v) => v === evento.target.value);
            if (novo) aoMudar(novo);
          }}
        >
          {valores.map((v) => (
            <option key={v} value={v}>
              {opcoes[v]}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}
