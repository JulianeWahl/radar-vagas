import type { Vaga } from '@radar/contratos';
import { Link } from 'react-router';
import { ExternalLink } from 'lucide-react';
import { BotaoPular } from './BotaoPular';
import { BotaoReabrir, BotaoVagaEncerrada, encerradaPorVoce } from './BotaoVagaEncerrada';
import { Badge } from './ui/Badge';
import { JaMeCandidatei } from './JaMeCandidatei';
import { Botao, estiloDeBotao } from './ui/Botao';

type Props = {
  vaga: Pick<Vaga, 'id' | 'titulo' | 'empresa' | 'url' | 'urlCandidatura' | 'situacao' | 'candidaturaStatus' | 'fonte'>;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  aoDesfazer: () => void;
};

export function AcoesDaVaga({ vaga, ocupada, aoPular, aoDesfazer }: Props) {
  return (
    <div className="mt-5 flex flex-wrap gap-2.5">
      {vaga.urlCandidatura && (
        <a href={vaga.urlCandidatura} target="_blank" rel="noopener noreferrer" className={estiloDeBotao({ variante: 'principal' })}>
          <ExternalLink aria-hidden="true" className="size-4" />
          Abrir site da vaga
          <span className="sr-only"> {vaga.titulo} (nova aba)</span>
        </a>
      )}
      {!vaga.urlCandidatura && !vaga.url && <Badge>Sem link</Badge>}
      {vaga.url && (
        <a
          href={vaga.url}
          target="_blank"
          rel="noopener noreferrer"
          className={estiloDeBotao({
            variante: vaga.urlCandidatura ? 'secundario' : 'principal',
          })}
        >
          {!vaga.urlCandidatura && <ExternalLink aria-hidden="true" className="size-4" />}
          {vaga.urlCandidatura ? 'Ver anúncio' : 'Abrir vaga'}
          <span className="sr-only"> {vaga.titulo} (nova aba)</span>
        </a>
      )}
      {vaga.situacao === 'nova' && <JaMeCandidatei vaga={vaga} />}
      {vaga.situacao === 'nova' && <BotaoPular titulo={vaga.titulo} ocupada={ocupada} aoPular={aoPular} />}
      <BotaoVagaEncerrada vaga={vaga} />
      {encerradaPorVoce(vaga) && <Badge>Encerrada por você</Badge>}
      <BotaoReabrir vaga={vaga} />
      {vaga.situacao === 'pulada' && (
        <Botao aria-disabled={ocupada} onClick={() => !ocupada && aoDesfazer()}>
          Devolver à fila<span className="sr-only"> {vaga.titulo}</span>
        </Botao>
      )}
      {vaga.fonte === 'manual' && (
        <Link to={`/vagas/${vaga.id}/editar`} className={estiloDeBotao({ variante: 'fantasma' })}>
          Editar<span className="sr-only"> {vaga.titulo}</span>
        </Link>
      )}
    </div>
  );
}
