import { Campo } from '../ui/Campo';
import { Select } from '../ui/Select';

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
        <Select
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
        </Select>
      )}
    </Campo>
  );
}
