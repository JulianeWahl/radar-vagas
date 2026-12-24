import { IDADE_PADRAO, type ListaVagas } from '@radar/contratos';
import { NOME_DO_MODELO, nomeDaFonte, nomeDoPais } from './rotulos';
import { estiloDeEntrada } from './ui/Campo';
import { Select } from './ui/Select';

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
      // Sem "Qualquer": o padrão já é um filtro, e "Mostrar todas" tira o filtro.
      padrao: String(IDADE_PADRAO),
      opcoes: [
        ['7', 'Últimos 7 dias'],
        ['15', 'Últimos 15 dias'],
        ['30', 'Últimos 30 dias'],
        ['90', 'Últimos 90 dias'],
        ['todas', 'Mostrar todas'],
      ] as const,
    },
    { nome: 'modelo', rotulo: 'Modelo', opcoes: Object.entries(NOME_DO_MODELO) },
    { nome: 'pais', rotulo: 'País', opcoes: opcoes.paises.map((p) => [p, nomeDoPais(p)] as const) },
    { nome: 'fonte', rotulo: 'Fonte', opcoes: opcoes.fontes.map((f) => [f, nomeDaFonte(f)] as const) },
    { nome: 'plenoPossivel', rotulo: 'Pleno possível', opcoes: [['sim', 'Só pleno possível']] as const },
  ];

  return (
    <fieldset className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <legend className="sr-only">Filtros</legend>
      {campos.map((campo) => (
        <div key={campo.nome}>
          <label htmlFor={`filtro-${campo.nome}`} className="text-sm text-texto-suave">
            {campo.rotulo}
          </label>
          <Select
            id={`filtro-${campo.nome}`}
            value={parametros.get(campo.nome) ?? ('padrao' in campo ? campo.padrao : '')}
            onChange={(evento) => {
              const valor = evento.target.value;
              aoMudar(campo.nome, 'padrao' in campo && valor === campo.padrao ? '' : valor);
            }}
            className={estiloDeEntrada()}
          >
            {!('padrao' in campo) && <option value="">Qualquer</option>}
            {campo.opcoes.map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </Select>
        </div>
      ))}
    </fieldset>
  );
}
