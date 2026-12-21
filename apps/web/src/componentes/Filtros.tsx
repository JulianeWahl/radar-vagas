import type { ListaVagas } from '@radar/contratos';
import { entrada } from './estilos';
import { NOME_DO_MODELO, nomeDaFonte, nomeDoPais } from './rotulos';

type Props = {
  parametros: URLSearchParams;
  opcoes: ListaVagas['opcoes'];
  comNota: boolean;
  aoMudar: (nome: string, valor: string) => void;
};

export function Filtros({ parametros, opcoes, comNota, aoMudar }: Props) {
  const campos = [
    ...(comNota
      ? [{ nome: 'notaMin', rotulo: 'Nota mínima', opcoes: ['20', '40', '60', '80'].map((n) => [n, n] as const) }]
      : []),
    {
      nome: 'dias',
      rotulo: 'Publicação',
      opcoes: [
        ['7', 'Últimos 7 dias'],
        ['15', 'Últimos 15 dias'],
      ] as const,
    },
    { nome: 'modelo', rotulo: 'Modelo', opcoes: Object.entries(NOME_DO_MODELO) },
    { nome: 'pais', rotulo: 'País', opcoes: opcoes.paises.map((p) => [p, nomeDoPais(p)] as const) },
    { nome: 'fonte', rotulo: 'Fonte', opcoes: opcoes.fontes.map((f) => [f, nomeDaFonte(f)] as const) },
  ];

  return (
    <fieldset className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <legend className="sr-only">Filtros</legend>
      {campos.map((campo) => (
        <div key={campo.nome}>
          <label htmlFor={`filtro-${campo.nome}`} className="text-sm text-texto-suave">
            {campo.rotulo}
          </label>
          <select
            id={`filtro-${campo.nome}`}
            value={parametros.get(campo.nome) ?? ''}
            onChange={(evento) => aoMudar(campo.nome, evento.target.value)}
            className={entrada}
          >
            <option value="">Qualquer</option>
            {campo.opcoes.map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </div>
      ))}
    </fieldset>
  );
}
