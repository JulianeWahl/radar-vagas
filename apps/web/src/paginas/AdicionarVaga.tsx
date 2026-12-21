import { esquemaNovaVaga, type NovaVaga } from '@radar/contratos';
import { useMutation } from '@tanstack/react-query';
import { useState, type SyntheticEvent } from 'react';
import { ErroDaApi } from '../api/cliente';
import { adicionarVaga } from '../api/vagas';
import { Campo } from '../componentes/Campo';

type Erros = Partial<Record<string, string[]>>;

export function AdicionarVaga() {
  const [errosLocais, setErrosLocais] = useState<Erros>({});
  const envio = useMutation({ mutationFn: adicionarVaga });
  const errosDaApi = envio.error instanceof ErroDaApi ? envio.error.campos : {};
  const erros: Erros = { ...errosDaApi, ...errosLocais };

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (envio.isPending) return;
    const formulario = evento.currentTarget;
    const resultado = esquemaNovaVaga.safeParse(Object.fromEntries(new FormData(formulario)));
    envio.reset();

    if (!resultado.success) {
      const novos: Erros = {};
      for (const { path, message } of resultado.error.issues) (novos[String(path[0])] ??= []).push(message);
      setErrosLocais(novos);
      const primeiro = formulario.elements.namedItem(String(resultado.error.issues[0]?.path[0]));
      if (primeiro instanceof HTMLElement) primeiro.focus();
      return;
    }
    setErrosLocais({});
    enviarVaga(resultado.data, formulario);
  }

  function enviarVaga(vaga: NovaVaga, formulario: HTMLFormElement) {
    envio.mutate(vaga, {
      onSuccess: () => {
        formulario.reset();
        formulario.querySelector('input')?.focus();
      },
    });
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Adicionar vaga</h1>
      <p className="mt-1 text-texto-suave">Cole aqui uma vaga do LinkedIn, da Gupy ou de qualquer site.</p>

      <form noValidate onSubmit={aoEnviar} className="mt-6 grid max-w-2xl gap-5">
        <Campo nome="url" rotulo="Link da vaga" erro={erros.url?.[0]}>
          {(atributos) => <input {...atributos} type="url" inputMode="url" autoComplete="off" required />}
        </Campo>
        <Campo nome="titulo" rotulo="Título" erro={erros.titulo?.[0]}>
          {(atributos) => <input {...atributos} type="text" autoComplete="off" required />}
        </Campo>
        <Campo nome="empresa" rotulo="Empresa" ajuda="Deixe em branco se o anúncio não informar." erro={erros.empresa?.[0]}>
          {(atributos) => <input {...atributos} type="text" autoComplete="off" />}
        </Campo>
        <Campo nome="descricao" rotulo="Descrição" erro={erros.descricao?.[0]}>
          {(atributos) => <textarea {...atributos} rows={12} required />}
        </Campo>

        <button
          type="submit"
          aria-disabled={envio.isPending}
          className="cursor-pointer justify-self-start rounded bg-destaque px-4 py-2 font-medium text-superficie"
        >
          {envio.isPending ? 'Salvando...' : 'Salvar vaga'}
        </button>

        <div aria-live="polite">
          {Object.keys(errosLocais).length > 0 && <p className="text-perigo">Confira os campos indicados.</p>}
          {envio.isError && (
            <p className="text-perigo">
              {envio.error instanceof ErroDaApi ? envio.error.message : 'A API respondeu em um formato inesperado.'}
            </p>
          )}
          {envio.isSuccess && <p className="text-sucesso">Vaga salva: {envio.data.titulo}.</p>}
        </div>
      </form>
    </>
  );
}
