import { Campo } from '../ui/Campo';
import { Escolha } from './Escolha';
import { ListaEditavel } from './ListaEditavel';
import { NOS_DOIS_IDIOMAS, TIPOS } from './opcoes';
import { novaExperiencia, type Erros, type ExperienciaRascunho, type HabilidadeRascunho } from './rascunho';

type Props = {
  itens: ExperienciaRascunho[];
  habilidades: HabilidadeRascunho[];
  erros: Erros;
  aoMudar: (itens: ExperienciaRascunho[]) => void;
};

export function Experiencias({ itens, habilidades, erros, aoMudar }: Props) {
  const comNome = habilidades.filter((h) => h.nome.trim());
  return (
    <ListaEditavel
      nome="experiencias"
      titulo="Onde usei"
      ajuda="Empregos, projetos e cursos. A resposta sempre diz o tipo, então um projeto pessoal nunca vira emprego."
      vazio="Sem nada aqui, as respostas sobre tecnologias ficam em branco."
      textoDoBotao="Adicionar experiência"
      itens={itens}
      criar={novaExperiencia}
      aoMudar={aoMudar}
    >
      {(experiencia, id, mudar) => (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo nome={`${id}.nome`} rotulo="Nome da empresa, projeto ou curso" erro={erros[`${id}.nome`]}>
              {(a) => <input {...a} value={experiencia.nome} onChange={(e) => mudar({ nome: e.target.value })} />}
            </Campo>
            <Escolha
              id={`${id}.tipo`}
              rotulo="Tipo"
              opcoes={TIPOS}
              valor={experiencia.tipo}
              aoMudar={(tipo) => mudar({ tipo })}
            />
            {NOS_DOIS_IDIOMAS.map(({ sufixo, nome, lang }) => {
              const campo = `papel${sufixo}` as const;
              return (
                <Campo key={campo} nome={`${id}.${campo}`} rotulo={`Seu papel ${nome}`} erro={erros[`${id}.${campo}`]}>
                  {(a) => (
                    <input
                      {...a}
                      lang={lang}
                      value={experiencia[campo] ?? ''}
                      onChange={(e) => mudar({ [campo]: e.target.value })}
                    />
                  )}
                </Campo>
              );
            })}
            <Campo nome={`${id}.inicio`} rotulo="Início" erro={erros[`${id}.inicio`]}>
              {(a) => (
                <input
                  {...a}
                  type="month"
                  value={experiencia.inicio ?? ''}
                  onChange={(e) => mudar({ inicio: e.target.value })}
                />
              )}
            </Campo>
            <Campo nome={`${id}.fim`} rotulo="Fim (em branco se continua)" erro={erros[`${id}.fim`]}>
              {(a) => (
                <input {...a} type="month" value={experiencia.fim ?? ''} onChange={(e) => mudar({ fim: e.target.value })} />
              )}
            </Campo>
            {NOS_DOIS_IDIOMAS.map(({ sufixo, nome, lang }) => {
              const campo = `descricao${sufixo}` as const;
              return (
                <Campo
                  key={campo}
                  nome={`${id}.${campo}`}
                  rotulo={`O que você fez, ${nome}`}
                  erro={erros[`${id}.${campo}`]}
                >
                  {(a) => (
                    <textarea
                      {...a}
                      rows={3}
                      lang={lang}
                      value={experiencia[campo] ?? ''}
                      onChange={(e) => mudar({ [campo]: e.target.value })}
                    />
                  )}
                </Campo>
              );
            })}
          </div>
          <fieldset className="min-w-0">
            <legend className="font-medium">Habilidades que você usou</legend>
            {comNome.length === 0 && <p className="text-sm">Adicione as habilidades primeiro.</p>}
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {comNome.map((h) => (
                <label key={h.chave} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={experiencia.habilidades.includes(h.chave)}
                    onChange={(e) =>
                      mudar({
                        habilidades: e.target.checked
                          ? [...experiencia.habilidades, h.chave]
                          : experiencia.habilidades.filter((chave) => chave !== h.chave),
                      })
                    }
                  />
                  {h.nome}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
    </ListaEditavel>
  );
}
