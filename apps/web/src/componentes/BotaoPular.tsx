import { useId, useRef, useState, type SyntheticEvent } from 'react';
import { Botao } from './ui/Botao';
import { estiloDeEntrada } from './ui/Campo';

type Props = {
  titulo: string;
  ocupada: boolean;
  aoPular: (motivo: string) => void;
  /** "Pular" na fila, "Descartar" no Top 10: a ação é a mesma. */
  rotulo?: string;
};

const MOTIVOS_COMUNS = ['Exige mudança', 'Nível acima do meu', 'Tecnologia fora do meu foco', 'Salário baixo', 'Já me candidatei'];

/** O botão abre um formulário curto com o motivo, que fica guardado na vaga. */
export function BotaoPular({ titulo, ocupada, aoPular, rotulo = 'Pular' }: Props) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  function confirmar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const motivo = new FormData(evento.currentTarget).get('motivo');
    if (!ocupada && typeof motivo === 'string' && motivo.trim()) aoPular(motivo.trim());
  }

  function cancelar() {
    setAberto(false);
    botao.current?.focus();
  }

  return (
    <>
      <Botao ref={botao} variante="fantasma" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        {rotulo}
        <span className="sr-only"> {titulo}</span>
      </Botao>
      {aberto && (
        // basis-full: numa linha de botões, o formulário desce para a linha de baixo.
        <form onSubmit={confirmar} className="grid max-w-md basis-full gap-3 rounded-cartao bg-superficie-suave p-4">
          <div>
            <label htmlFor={`${id}-motivo`} className="font-medium">
              Por que você vai {rotulo.toLowerCase()}?
            </label>
            <input
              id={`${id}-motivo`}
              name="motivo"
              required
              maxLength={200}
              autoFocus
              autoComplete="off"
              list={`${id}-motivos`}
              className={`mt-1 ${estiloDeEntrada()}`}
            />
            <datalist id={`${id}-motivos`}>
              {MOTIVOS_COMUNS.map((motivo) => (
                <option key={motivo} value={motivo} />
              ))}
            </datalist>
          </div>
          <div className="flex gap-2.5">
            <Botao type="submit" variante="principal" aria-disabled={ocupada}>
              Confirmar
            </Botao>
            <Botao variante="fantasma" onClick={cancelar}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </>
  );
}
