import { esquemaGrupoAfirmativo, esquemaPerfil, NOME_DO_GRUPO_AFIRMATIVO, type GrupoAfirmativo, type Perfil } from '@radar/contratos';
import { useState, type SyntheticEvent } from 'react';
import { ErroDaApi } from '../../api/cliente';
import { useAvisoAoSair } from '../avisoDeSaida';
import { Campo } from '../ui/Campo';
import { mensagemDoErro } from '../mensagemDoErro';
import { Experiencias } from './Experiencias';
import { Habilidades } from './Habilidades';
import { BuscasRapidas } from './BuscasRapidas';
import { Idiomas } from './Idiomas';
import { NOS_DOIS_IDIOMAS } from './opcoes';
import { agruparErros, paraPerfil, paraRascunho, PERFIL_VAZIO, type Erros, type Rascunho } from './rascunho';
import { Botao } from '../ui/Botao';

const CONTATO = [
  { campo: 'email', rotulo: 'E-mail', tipo: 'email', preenchimento: 'email' },
  { campo: 'telefone', rotulo: 'Telefone', tipo: 'tel', preenchimento: 'tel' },
  { campo: 'cidade', rotulo: 'Cidade', tipo: 'text', preenchimento: 'off' },
  { campo: 'linkedin', rotulo: 'LinkedIn', tipo: 'url', preenchimento: 'off' },
  { campo: 'github', rotulo: 'GitHub', tipo: 'url', preenchimento: 'off' },
  { campo: 'portfolio', rotulo: 'Portfólio', tipo: 'url', preenchimento: 'off' },
] as const;

const TEXTOS = [
  { campo: 'apresentacao', rotulo: 'Apresentação', linhas: 4 },
  { campo: 'pretensao', rotulo: 'Pretensão salarial', linhas: 2 },
  { campo: 'disponibilidade', rotulo: 'Disponibilidade', linhas: 2 },
  { campo: 'modeloTrabalho', rotulo: 'Modelo de trabalho', linhas: 2 },
] as const;

type Props = {
  perfil: Perfil | null;
  salvando: boolean;
  erro: Error | null;
  sucesso: string | null;
  aoSalvar: (perfil: Perfil, aoFalhar: () => void) => void;
};

export function FormularioPerfil({ perfil, salvando, erro, sucesso, aoSalvar }: Props) {
  const [dados, setDados] = useState<Rascunho>(() => paraRascunho(perfil ?? PERFIL_VAZIO));
  const [mudou, setMudou] = useState(false);
  const [errosLocais, setErrosLocais] = useState<Erros>({});
  useAvisoAoSair(mudou || salvando);

  const temErroLocal = Object.keys(errosLocais).length > 0;
  const erros = temErroLocal ? errosLocais : lerErrosDaApi(erro);

  function mudar(parte: Partial<Rascunho>) {
    setDados((atual) => ({ ...atual, ...parte }));
    setMudou(true);
  }

  function aoEnviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) return;
    const resultado = esquemaPerfil.safeParse(paraPerfil(dados));
    if (resultado.success) {
      setErrosLocais({});
      // Marca antes da resposta: o que ela digitar durante o envio volta a contar como mudança.
      setMudou(false);
      aoSalvar(resultado.data, () => setMudou(true));
      return;
    }
    const novos = agruparErros(resultado.error.issues);
    setErrosLocais(novos);
    const primeiro = Object.keys(novos)[0];
    if (primeiro) document.getElementById(primeiro)?.focus();
  }

  return (
    <form noValidate onSubmit={aoEnviar} className="mt-6 grid gap-10">
      <section aria-labelledby="titulo-dados">
        <h2 id="titulo-dados" className="text-lg font-semibold">
          Dados e contato
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo nome="nome" rotulo="Nome" erro={erros.nome}>
            {(a) => (
              <input {...a} required autoComplete="name" value={dados.nome} onChange={(e) => mudar({ nome: e.target.value })} />
            )}
          </Campo>
          {CONTATO.map(({ campo, rotulo, tipo, preenchimento }) => (
            <Campo key={campo} nome={campo} rotulo={rotulo} erro={erros[campo]}>
              {(a) => (
                <input
                  {...a}
                  type={tipo}
                  autoComplete={preenchimento}
                  value={dados[campo] ?? ''}
                  onChange={(e) => mudar({ [campo]: e.target.value })}
                />
              )}
            </Campo>
          ))}
          <Campo
            nome="anosExperiencia"
            rotulo="Anos completos de experiência"
            ajuda="Em branco, a nota não compara os anos pedidos."
            erro={erros.anosExperiencia}
          >
            {(a) => (
              <input
                {...a}
                type="number"
                min={0}
                max={60}
                value={dados.anosExperiencia ?? ''}
                onChange={(e) => mudar({ anosExperiencia: e.target.value === '' ? null : Number(e.target.value) })}
              />
            )}
          </Campo>
          <Campo
            nome="cidadesProximas"
            rotulo="Cidades em que você trabalharia sem se mudar"
            ajuda="Separe por vírgulas."
            erro={erros.cidadesProximas}
          >
            {(a) => (
              <input {...a} value={dados.cidadesProximas} onChange={(e) => mudar({ cidadesProximas: e.target.value })} />
            )}
          </Campo>
          <Campo
            nome="cidadesDeInteresse"
            rotulo="Cidades de interesse para híbrido e presencial"
            ajuda="Vaga híbrida ou presencial numa delas ganha bônus na nota. Separe por vírgulas."
            erro={erros.cidadesDeInteresse}
          >
            {(a) => (
              <input {...a} value={dados.cidadesDeInteresse} onChange={(e) => mudar({ cidadesDeInteresse: e.target.value })} />
            )}
          </Campo>
          <label className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={dados.cursoConcluido}
              onChange={(e) => mudar({ cursoConcluido: e.target.checked })}
            />
            Já concluí a graduação
          </label>
          <div className="sm:col-span-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-describedby="ajuda-priorizar-brasil"
                checked={dados.priorizarBrasil}
                onChange={(e) => mudar({ priorizarBrasil: e.target.checked })}
              />
              Priorizar vagas no Brasil
            </label>
            <p id="ajuda-priorizar-brasil" className="mt-1 text-sm text-texto-suave">
              No Top 10, entre vagas com a mesma nota, a de empresa ou local no Brasil vem antes. A nota não muda.
            </p>
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="font-medium">Vagas afirmativas em que me encaixo</legend>
            <p className="text-sm text-texto-suave">
              A vaga afirmativa para um grupo marcado ganha uma etiqueta e vem antes no Top 10. A nota não muda. Fica só neste computador.
            </p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {esquemaGrupoAfirmativo.options.map((grupo) => (
                <label key={grupo} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={dados.gruposAfirmativos.includes(grupo)}
                    onChange={(e) => mudar({ gruposAfirmativos: alternar(dados.gruposAfirmativos, grupo, e.target.checked) })}
                  />
                  {primeiraMaiuscula(NOME_DO_GRUPO_AFIRMATIVO[grupo])}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section aria-labelledby="titulo-textos">
        <h2 id="titulo-textos" className="text-lg font-semibold">
          Textos das respostas
        </h2>
        <p className="text-sm text-texto-suave">
          O radar copia estes textos sem mudar e sem traduzir. O que ficar em branco aparece na vaga como “Você precisa
          preencher”.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {TEXTOS.flatMap(({ campo, rotulo, linhas }) =>
            NOS_DOIS_IDIOMAS.map(({ sufixo, nome, lang }) => {
              const chave = `${campo}${sufixo}` as const;
              return (
                <Campo key={chave} nome={chave} rotulo={`${rotulo} ${nome}`} erro={erros[chave]}>
                  {(a) => (
                    <textarea
                      {...a}
                      rows={linhas}
                      lang={lang}
                      value={dados[chave] ?? ''}
                      onChange={(e) => mudar({ [chave]: e.target.value })}
                    />
                  )}
                </Campo>
              );
            }),
          )}
        </div>
      </section>

      <Habilidades itens={dados.habilidades} erros={erros} aoMudar={(habilidades) => mudar({ habilidades })} />
      <Experiencias
        itens={dados.experiencias}
        habilidades={dados.habilidades}
        erros={erros}
        aoMudar={(experiencias) => mudar({ experiencias })}
      />
      <Idiomas itens={dados.idiomas} erros={erros} aoMudar={(idiomas) => mudar({ idiomas })} />
      <BuscasRapidas itens={dados.buscasRapidas} erros={erros} aoMudar={(buscasRapidas) => mudar({ buscasRapidas })} />

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-borda bg-fundo px-4 py-3">
        <Botao variante="principal" type="submit" aria-disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar perfil'}
        </Botao>
        <div aria-live="polite">
          {temErroLocal && <p className="text-perigo">Confira os campos indicados.</p>}
          {!temErroLocal && erro && <p className="text-perigo">{mensagemDoErro(erro)}</p>}
          {!temErroLocal && !erro && mudou && <p className="text-alerta">Há mudanças não salvas.</p>}
          {!temErroLocal && !erro && !mudou && sucesso && <p className="text-sucesso">{sucesso}</p>}
        </div>
      </div>
    </form>
  );
}

function lerErrosDaApi(erro: Error | null): Erros {
  if (!(erro instanceof ErroDaApi)) return {};
  return agruparErros(
    Object.entries(erro.campos).flatMap(([campo, [message]]) => (message ? [{ path: [campo], message }] : [])),
  );
}

// Mantém a ordem das opções, para o perfil salvo não mudar só pela ordem dos cliques.
function alternar(lista: GrupoAfirmativo[], grupo: GrupoAfirmativo, marcado: boolean): GrupoAfirmativo[] {
  return esquemaGrupoAfirmativo.options.filter((g) => (g === grupo ? marcado : lista.includes(g)));
}

const primeiraMaiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
