import type { Candidatura } from '@radar/contratos';
import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { salvarAnotacoes } from '../../api/candidaturas';
import { useAvisoAoFechar } from '../avisoDeSaida';
import { mensagemDoErro } from '../mensagemDoErro';
import { Botao } from '../ui/Botao';
import { estiloDeEntrada } from '../ui/Campo';

type Props = { candidatura: Candidatura; aoMudar: (nova: Candidatura) => void };

export function Anotacoes({ candidatura, aoMudar }: Props) {
  const id = useId();
  // Null enquanto não há mudança: o campo mostra o que veio da API.
  const [rascunho, setRascunho] = useState<string | null>(null);
  const envio = useMutation({
    mutationFn: (texto: string) => salvarAnotacoes(candidatura.id, texto),
    onSuccess: (nova, enviado) => {
      aoMudar(nova);
      setRascunho((atual) => (atual === enviado ? null : atual));
    },
  });
  const texto = rascunho ?? candidatura.anotacoes;
  const mudou = rascunho !== null && rascunho !== candidatura.anotacoes;
  useAvisoAoFechar(mudou);

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!envio.isPending) envio.mutate(texto);
      }}
    >
      <label htmlFor={id} className="sr-only">
        Anotações
      </label>
      <textarea
        id={id}
        value={texto}
        maxLength={10_000}
        onChange={(evento) => setRascunho(evento.target.value)}
        className={`field-sizing-content min-h-24 ${estiloDeEntrada()}`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Botao variante="secundario" type="submit" aria-disabled={envio.isPending || !mudou}>
          Salvar anotações
        </Botao>
        <span aria-live="polite" className="text-sm">
          {envio.isPending && 'Salvando...'}
          {envio.isError && <span className="text-perigo">Não foram salvas. {mensagemDoErro(envio.error)}</span>}
          {envio.isSuccess && !mudou && <span className="text-sucesso">Salvas.</span>}
          {mudou && !envio.isPending && 'Há mudanças não salvas.'}
        </span>
      </div>
    </form>
  );
}
