import { faixaDaNota, type Faixa } from '../rotulos';

const COR: Record<Faixa, string> = { alta: 'text-nota-alta', media: 'text-nota-media', baixa: 'text-nota-baixa' };
const RAIO = 15.5;
const VOLTA = 2 * Math.PI * RAIO;
// O 100 tem três algarismos e precisa de uma letra menor para caber dentro do anel.
const TAMANHO_DO_NUMERO = { medio: ['text-xl', 'text-base'], grande: ['text-2xl', 'text-xl'] } as const;

type Props = { nota: number; tamanho?: 'medio' | 'grande'; parcial?: boolean };

/**
 * O anel enche conforme a nota e muda de cor pela faixa. O número fica no centro e a faixa vai escrita
 * embaixo, para quem não distingue as cores. O leitor de tela ouve tudo numa frase só, pelo aria-label.
 */
export function AnelNota({ nota, tamanho = 'medio', parcial = false }: Props) {
  const { faixa, nome } = faixaDaNota(nota);
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        role="img"
        aria-label={`Nota ${nota} de 100, ${nome}${parcial ? ', parcial' : ''}`}
        className={`relative ${tamanho === 'grande' ? 'size-20' : 'size-16'}`}
      >
        <svg viewBox="0 0 36 36" aria-hidden="true" className="size-full -rotate-90">
          <circle cx="18" cy="18" r={RAIO} fill="none" strokeWidth="3" className="stroke-borda" />
          <circle
            cx="18"
            cy="18"
            r={RAIO}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap={nota > 0 ? 'round' : 'butt'}
            strokeDasharray={`${(VOLTA * nota) / 100} ${VOLTA}`}
            className={COR[faixa]}
          />
        </svg>
        <span
          aria-hidden="true"
          className={`absolute inset-0 grid place-items-center font-titulo font-semibold tracking-tight tabular-nums ${TAMANHO_DO_NUMERO[tamanho][nota === 100 ? 1 : 0]}`}
        >
          {nota}
        </span>
      </div>
      <span aria-hidden="true" className={`text-xs font-semibold ${COR[faixa]}`}>
        {nome}
      </span>
    </div>
  );
}
