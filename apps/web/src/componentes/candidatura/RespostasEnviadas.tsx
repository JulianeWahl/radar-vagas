import type { CopiaRespostas, Resposta } from '@radar/contratos';
import { useState } from 'react';
import { NOME_DO_IDIOMA } from '../rotulos';
import { Copy } from 'lucide-react';
import { Botao } from '../ui/Botao';

export function RespostasEnviadas({ copia }: { copia: CopiaRespostas }) {
  return (
    <>
      <p className="text-sm text-texto-suave">
        Em {NOME_DO_IDIOMA[copia.idioma].toLowerCase()}, como estavam ao autorizar. Mudar o perfil não muda este texto.
      </p>
      <ul className="mt-3 grid gap-5">
        {copia.respostas.map((resposta) => (
          <li key={resposta.pergunta}>
            <Item resposta={resposta} idioma={copia.idioma} />
          </li>
        ))}
      </ul>
    </>
  );
}

type Copia = 'copiada' | 'falhou' | null;

function Item({ resposta, idioma }: { resposta: Resposta; idioma: 'pt' | 'en' }) {
  const [copia, setCopia] = useState<Copia>(null);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(resposta.texto);
      setCopia('copiada');
    } catch (erro) {
      console.error(erro);
      setCopia('falhou');
    }
  }

  return (
    <div>
      <h3 className="font-medium">{resposta.titulo}</h3>
      {resposta.falta && <p className="text-sm text-alerta">Ficou incompleta: {resposta.falta}</p>}
      {resposta.texto ? (
        <p lang={idioma === 'pt' ? 'pt-BR' : 'en'} className="mt-1 whitespace-pre-wrap wrap-anywhere rounded-campo bg-fundo p-3">
          {resposta.texto}
        </p>
      ) : (
        <p className="mt-1 text-texto-suave">Em branco.</p>
      )}
      {resposta.texto && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Botao tamanho="pequeno" onClick={() => void copiar()}>
            <Copy aria-hidden="true" className="size-4" />
            Copiar<span className="sr-only">: {resposta.titulo}</span>
          </Botao>
          <span aria-live="polite" className="text-sm">
            {copia === 'copiada' && <span className="text-sucesso">Copiada.</span>}
            {copia === 'falhou' && (
              <span className="text-perigo">Não deu para copiar. Selecione o texto e use Ctrl+C.</span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}
