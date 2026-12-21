import type { VagaResumo } from '@radar/contratos';
import { formatarData, formatarPontos, NOME_DO_MODELO, nomeDaFonte, tempoDesde } from './rotulos';

type SemContagem = Omit<VagaResumo, 'maisNoGrupo'>;

/** Empresa, data e nota. O título fica com quem usa, que decide o nível do cabeçalho. */
export function EmpresaEData({ vaga }: { vaga: SemContagem }) {
  const data = vaga.publicadaEm ?? vaga.criadaEm;
  return (
    <>
      <p className="text-texto-suave">{vaga.empresa ?? 'Empresa não informada'}</p>
      <p className="mt-1 font-medium">
        {vaga.publicadaEm ? 'Publicada' : 'Adicionada'} {tempoDesde(data)}{' '}
        <span className="font-normal text-texto-suave">({formatarData(data)})</span>
      </p>
    </>
  );
}

export function Nota({ vaga }: { vaga: SemContagem }) {
  if (vaga.nota === null) return null;
  return (
    <p className="shrink-0 text-right text-texto-suave">
      <span className="sr-only">Nota </span>
      <strong className="text-2xl text-texto">{vaga.nota}</strong>
      <span className="text-sm"> de 100</span>
      {vaga.resumida && <span className="block text-sm font-medium text-alerta">Nota parcial</span>}
    </p>
  );
}

export function DetalhesDaVaga({ vaga }: { vaga: SemContagem }) {
  return (
    <>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <Dado nome="Modelo" valor={vaga.modelo ? NOME_DO_MODELO[vaga.modelo] : 'Não informado'} />
        <Dado nome="Local" valor={vaga.local ?? vaga.pais ?? 'Não informado'} />
        <Dado nome="Salário" valor={vaga.salario ?? 'Não informado'} />
        <Dado nome="Fonte" valor={nomeDaFonte(vaga.fonte)} />
      </dl>

      {(vaga.avisos.length > 0 || vaga.encerradaEm || vaga.repetidaDe) && (
        <ul aria-label="Avisos" className="mt-3 border-l-4 border-alerta pl-3 text-alerta">
          {vaga.encerradaEm && <li>Possivelmente encerrada: saiu da fonte em {formatarData(vaga.encerradaEm)}</li>}
          {vaga.repetidaDe && (
            <li>
              Possível repetida{vaga.repetidaDe.situacao === 'pulada' && ' de uma vaga que você pulou'}:{' '}
              <a href={vaga.repetidaDe.url} target="_blank" rel="noopener noreferrer" className="underline">
                {vaga.repetidaDe.titulo}, {nomeDaFonte(vaga.repetidaDe.fonte)}
                <span className="sr-only"> (nova aba)</span>
              </a>
            </li>
          )}
          {vaga.avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      )}
      {vaga.descarte && <p className="mt-3">Descartada: {vaga.descarte}</p>}
      {vaga.motivoPulo && <p className="mt-3">Você pulou: {vaga.motivoPulo}</p>}

      {vaga.motivos.length > 0 && (
        <ul aria-label="Motivos da nota" className="mt-3 grid gap-1">
          {vaga.motivos.map((motivo) => (
            <li key={motivo.texto} className="flex gap-3">
              <span className={`w-8 shrink-0 text-right tabular-nums ${corDosPontos(motivo.pontos)}`}>
                {formatarPontos(motivo.pontos)}
              </span>
              <span className="min-w-0">{motivo.texto}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Dado({ nome, valor }: { nome: string; valor: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-texto-suave">{nome}:</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function corDosPontos(pontos: number): string {
  if (pontos === 0) return 'text-texto-suave';
  return pontos > 0 ? 'text-sucesso' : 'text-perigo';
}
