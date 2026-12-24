import { PREFIXO_GOLPE, type Motivo, type VagaResumo } from '@radar/contratos';
import { BadgeCheck, Briefcase, Building2, Clock, MapPin, Rss, ShieldAlert, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { formatarData, formatarPontos, NOME_DO_MODELO, nomeDaFonte, tempoDesde } from './rotulos';
import { AnelNota } from './ui/AnelNota';
import { Badge } from './ui/Badge';

type SemContagem = Omit<VagaResumo, 'maisNoGrupo'>;

/** Empresa, data e nota. O título fica com quem usa, que decide o nível do cabeçalho. */
export function EmpresaEData({ vaga }: { vaga: SemContagem }) {
  const data = vaga.publicadaEm ?? vaga.criadaEm;
  return (
    <>
      <p className="mt-1 flex items-center gap-1.5 text-texto-suave">
        <Building2 aria-hidden="true" className="size-4 shrink-0" />
        {vaga.empresa ?? 'Empresa não informada'}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 font-medium">
        <Clock aria-hidden="true" className="size-4 shrink-0 text-texto-suave" />
        {vaga.publicadaEm ? 'Publicada' : 'Adicionada'} {tempoDesde(data)}{' '}
        <span className="font-normal text-texto-suave">({formatarData(data)})</span>
      </p>
    </>
  );
}

export function Nota({ vaga, tamanho }: { vaga: SemContagem; tamanho?: 'medio' | 'grande' }) {
  if (vaga.nota === null) return null;
  return (
    <div className="flex flex-col items-center gap-0.5">
      <AnelNota nota={vaga.nota} {...(tamanho && { tamanho })} />
      {vaga.resumida && (
        <span className="text-xs font-medium text-alerta">
          Nota parcial
        </span>
      )}
    </div>
  );
}

/** Separa os avisos de golpe dos outros: eles aparecem antes, em vermelho. */
export function separarAvisos(avisos: string[]): { golpe: string[]; outros: string[] } {
  return {
    golpe: avisos.filter((a) => a.startsWith(PREFIXO_GOLPE)).map((a) => a.slice(PREFIXO_GOLPE.length)),
    outros: avisos.filter((a) => !a.startsWith(PREFIXO_GOLPE)),
  };
}

export function AvisosDeGolpe({ avisos }: { avisos: string[] }) {
  if (avisos.length === 0) return null;
  return (
    <div className="mt-4 flex gap-2.5 rounded-campo bg-perigo-suave px-3.5 py-2.5 text-perigo">
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
      <div>
        <p className="font-semibold">Cuidado: pode ser golpe</p>
        <ul aria-label="Sinais de golpe" className="mt-1 grid gap-1">
          {avisos.map((aviso) => (
            <li key={aviso}>{aviso}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function MotivosDaNota({ motivos }: { motivos: Motivo[] }) {
  if (motivos.length === 0) return null;
  return (
    <ul aria-label="Motivos da nota" className="mt-4 flex flex-wrap gap-2">
      {motivos.map((motivo) => (
        <li key={motivo.texto} className="rounded-pilula border border-borda bg-superficie-suave px-3 py-0.5 text-sm">
          <span className={`font-semibold tabular-nums ${corDosPontos(motivo.pontos)}`}>{formatarPontos(motivo.pontos)}</span>{' '}
          {motivo.texto}
        </li>
      ))}
    </ul>
  );
}

export function DetalhesDaVaga({ vaga }: { vaga: SemContagem }) {
  const { golpe, outros } = separarAvisos(vaga.avisos);
  return (
    <>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <Dado icone={Briefcase} nome="Modelo" valor={vaga.modelo ? NOME_DO_MODELO[vaga.modelo] : null} />
        <Dado icone={MapPin} nome="Local" valor={vaga.local ?? vaga.pais} />
        <Dado icone={Wallet} nome="Salário" valor={vaga.salario} />
        <Dado icone={Rss} nome="Fonte" valor={nomeDaFonte(vaga.fonte)} />
      </dl>
      {vaga.plenoPossivel && (
        <p className="mt-2">
          <Badge tom="info">Pleno possível</Badge>
        </p>
      )}
      {vaga.origens.length > 0 && (
        <p className="mt-1.5 text-sm text-texto-suave">
          Também anunciada em{' '}
          {vaga.origens.map((origem, i) => (
            <span key={origem.fonte}>
              {i > 0 && ', '}
              {origem.url ? (
                <a href={origem.url} target="_blank" rel="noopener noreferrer" className="font-medium text-destaque underline underline-offset-4">
                  {nomeDaFonte(origem.fonte)}
                  <span className="sr-only"> (nova aba)</span>
                </a>
              ) : (
                nomeDaFonte(origem.fonte)
              )}
            </span>
          ))}
        </p>
      )}

      {vaga.afirmativaParaVoce && (
        <p className="mt-4 flex gap-2.5 rounded-campo bg-sucesso-suave px-3.5 py-2.5 font-medium text-sucesso">
          <BadgeCheck aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
          {vaga.afirmativaParaVoce}
        </p>
      )}
      <AvisosDeGolpe avisos={golpe} />
      {(outros.length > 0 || vaga.encerradaEm || vaga.repetidaDe) && (
        <div className="mt-4 flex gap-2.5 rounded-campo bg-alerta-suave px-3.5 py-2.5 text-alerta">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
          <ul aria-label="Avisos" className="grid gap-1">
            {vaga.encerradaEm && <li>Possivelmente encerrada: saiu da fonte em {formatarData(vaga.encerradaEm)}</li>}
            {vaga.repetidaDe && (
              <li>
                Possível repetida{vaga.repetidaDe.situacao === 'pulada' && ' de uma vaga que você pulou'}:{' '}
                {vaga.repetidaDe.url ? (
                  <a href={vaga.repetidaDe.url} target="_blank" rel="noopener noreferrer" className="underline">
                    {vaga.repetidaDe.titulo}, {nomeDaFonte(vaga.repetidaDe.fonte)}
                    <span className="sr-only"> (nova aba)</span>
                  </a>
                ) : (
                  `${vaga.repetidaDe.titulo}, ${nomeDaFonte(vaga.repetidaDe.fonte)}`
                )}
              </li>
            )}
            {outros.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </div>
      )}
      {vaga.descarte && <p className="mt-3">Descartada: {vaga.descarte}</p>}
      {vaga.motivoPulo && <p className="mt-3">Você pulou: {vaga.motivoPulo}</p>}

      <MotivosDaNota motivos={vaga.motivos} />
    </>
  );
}

/** O ícone mostra o que é o dado; o nome fica para o leitor de tela, e aparece quando o valor falta. */
function Dado({ icone: Icone, nome, valor }: { icone: LucideIcon; nome: string; valor: string | null }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icone aria-hidden="true" className="size-4 shrink-0 text-texto-suave" />
      <dt className="sr-only">{nome}:</dt>
      <dd className={valor ? '' : 'text-texto-suave'}>{valor ?? `${nome} não informado`}</dd>
    </div>
  );
}

function corDosPontos(pontos: number): string {
  if (pontos === 0) return 'text-texto-suave';
  return pontos > 0 ? 'text-sucesso' : 'text-perigo';
}
