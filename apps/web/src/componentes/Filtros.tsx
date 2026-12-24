import { IDADE_PADRAO, type ListaVagas } from '@radar/contratos';
import { SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';
import { etiquetasDosFiltros, type NomeDoFiltro } from './filtrosDaFila';
import { NOME_DO_MODELO, NOME_DO_NIVEL, nomeDaFonte, nomeDoPais } from './rotulos';
import { Botao } from './ui/Botao';
import { estiloDeEntrada } from './ui/Campo';
import { Select } from './ui/Select';

type Props = {
  parametros: URLSearchParams;
  opcoes: ListaVagas['opcoes'];
  comNota: boolean;
  aoMudar: (nome: NomeDoFiltro, valor: string) => void;
  aoTirar: (nome: NomeDoFiltro) => void;
  aoLimpar: () => void;
};

type Campo = { nome: NomeDoFiltro; rotulo: string; opcoes: readonly (readonly [string, string])[]; padrao?: string };

/** O painel "Filtrar", com todos os filtros juntos, e as etiquetas dos filtros ativos, cada uma com um X. */
export function Filtros({ parametros, opcoes, comNota, aoMudar, aoTirar, aoLimpar }: Props) {
  const [aberto, setAberto] = useState(false);
  const painel = useId();
  const etiquetas = etiquetasDosFiltros(parametros);

  const campos: Campo[] = [
    { nome: 'fonte', rotulo: 'Fonte', opcoes: opcoes.fontes.map((f) => [f, nomeDaFonte(f)] as const) },
    { nome: 'nivel', rotulo: 'Nível', opcoes: Object.entries(NOME_DO_NIVEL) },
    { nome: 'modelo', rotulo: 'Modelo', opcoes: Object.entries(NOME_DO_MODELO) },
    { nome: 'pais', rotulo: 'Local', opcoes: opcoes.paises.map((p) => [p, nomeDoPais(p)] as const) },
    { nome: 'plenoPossivel', rotulo: 'Pleno possível', opcoes: [['sim', 'Só pleno possível']] },
    {
      nome: 'dias',
      rotulo: 'Idade da vaga',
      // Sem "Qualquer": o padrão já é um filtro, e "Todas as datas" tira o filtro.
      padrao: String(IDADE_PADRAO),
      opcoes: [
        ['7', 'Últimos 7 dias'],
        ['15', 'Últimos 15 dias'],
        ['30', 'Últimos 30 dias'],
        ['90', 'Últimos 90 dias'],
        ['todas', 'Todas as datas'],
      ],
    },
    ...(comNota ? [{ nome: 'notaMin' as const, rotulo: 'Nota mínima', opcoes: ['20', '40', '60', '80'].map((n) => [n, `${n} ou mais`] as const) }] : []),
  ];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Botao variante="secundario" aria-expanded={aberto} aria-controls={painel} onClick={() => setAberto(!aberto)}>
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          Filtrar{etiquetas.length > 0 && ` (${etiquetas.length})`}
        </Botao>
        {etiquetas.length > 0 && (
          <ul aria-label="Filtros ativos" className="flex flex-wrap gap-2">
            {etiquetas.map(({ nome, texto }) => (
              <li key={nome}>
                <span className="inline-flex items-center gap-1 rounded-pilula bg-destaque-suave py-1 pr-1 pl-3 text-sm font-medium text-destaque">
                  {texto}
                  <button
                    type="button"
                    onClick={() => aoTirar(nome)}
                    aria-label={`Tirar o filtro ${texto}`}
                    className="cursor-pointer rounded-pilula p-0.5 hover:bg-destaque hover:text-fundo"
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <fieldset id={painel} hidden={!aberto} className="mt-3 rounded-campo border border-borda p-4">
        <legend className="sr-only">Filtros</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {campos.map((campo) => (
            <div key={campo.nome}>
              <label htmlFor={`filtro-${campo.nome}`} className="text-sm text-texto-suave">
                {campo.rotulo}
              </label>
              <Select
                id={`filtro-${campo.nome}`}
                value={parametros.get(campo.nome) ?? campo.padrao ?? ''}
                onChange={(evento) => {
                  const valor = evento.target.value;
                  aoMudar(campo.nome, campo.padrao !== undefined && valor === campo.padrao ? '' : valor);
                }}
                className={estiloDeEntrada()}
              >
                {campo.padrao === undefined && <option value="">Qualquer</option>}
                {campo.opcoes.map(([valor, texto]) => (
                  <option key={valor} value={valor}>
                    {texto}
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>
        <Botao
          variante="link"
          className="mt-3"
          aria-disabled={etiquetas.length === 0}
          onClick={() => {
            if (etiquetas.length > 0) aoLimpar();
          }}
        >
          Limpar filtros
        </Botao>
      </fieldset>
    </div>
  );
}
