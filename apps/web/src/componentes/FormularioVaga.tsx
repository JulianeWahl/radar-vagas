import { esquemaNovaVaga, type NovaVaga } from '@radar/contratos';
import { useState, type SyntheticEvent } from 'react';
import { ErroDaApi } from '../api/cliente';
import { Campo } from './ui/Campo';
import { mensagemDoErro } from './mensagemDoErro';
import { Botao } from './ui/Botao';

type Erros = Partial<Record<string, string[]>>;

type Props = {
  inicial?: { url: string; titulo: string; empresa: string | null; descricao: string };
  textoDoBotao: string;
  salvando: boolean;
  erro: Error | null;
  sucesso: string | null;
  aoSalvar: (vaga: NovaVaga, formulario: HTMLFormElement) => void;
};

export function FormularioVaga({ inicial, textoDoBotao, salvando, erro, sucesso, aoSalvar }: Props) {
  const [errosLocais, setErrosLocais] = useState<Erros>({});
  const erros: Erros = { ...(erro instanceof ErroDaApi ? erro.campos : {}), ...errosLocais };
  const temErroLocal = Object.keys(errosLocais).length > 0;

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    const formulario = evento.currentTarget;
    const resultado = esquemaNovaVaga.safeParse(Object.fromEntries(new FormData(formulario)));
    if (resultado.success) {
      setErrosLocais({});
      aoSalvar(resultado.data, formulario);
      return;
    }
    const novos: Erros = {};
    for (const { path, message } of resultado.error.issues) (novos[String(path[0])] ??= []).push(message);
    setErrosLocais(novos);
    const primeiro = formulario.elements.namedItem(String(resultado.error.issues[0]?.path[0]));
    if (primeiro instanceof HTMLElement) primeiro.focus();
  }

  return (
    <form noValidate onSubmit={aoEnviar} className="grid max-w-2xl gap-5">
      <Campo nome="url" rotulo="Link da vaga" erro={erros.url?.[0]}>
        {(atributos) => (
          <input {...atributos} type="url" autoComplete="off" required defaultValue={inicial?.url} />
        )}
      </Campo>
      <Campo nome="titulo" rotulo="Título" erro={erros.titulo?.[0]}>
        {(atributos) => (
          <input {...atributos} type="text" autoComplete="off" required defaultValue={inicial?.titulo} />
        )}
      </Campo>
      <Campo nome="empresa" rotulo="Empresa" ajuda="Deixe em branco se o anúncio não informar." erro={erros.empresa?.[0]}>
        {(atributos) => (
          <input {...atributos} type="text" autoComplete="off" defaultValue={inicial?.empresa ?? ''} />
        )}
      </Campo>
      <Campo nome="descricao" rotulo="Descrição" erro={erros.descricao?.[0]}>
        {(atributos) => <textarea {...atributos} rows={12} required defaultValue={inicial?.descricao} />}
      </Campo>

      <Botao variante="principal" type="submit" aria-disabled={salvando} className="justify-self-start">
        {salvando ? 'Salvando...' : textoDoBotao}
      </Botao>

      <div aria-live="polite">
        {temErroLocal && <p className="text-perigo">Confira os campos indicados.</p>}
        {!temErroLocal && erro && <p className="text-perigo">{mensagemDoErro(erro)}</p>}
        {!temErroLocal && sucesso && <p className="text-sucesso">{sucesso}</p>}
      </div>
    </form>
  );
}
