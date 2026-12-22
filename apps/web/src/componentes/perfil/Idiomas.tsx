import { Campo } from '../ui/Campo';
import { Escolha } from './Escolha';
import { ListaEditavel } from './ListaEditavel';
import { NIVEIS } from './opcoes';
import { novoIdioma, type Erros, type IdiomaRascunho } from './rascunho';

type Props = { itens: IdiomaRascunho[]; erros: Erros; aoMudar: (itens: IdiomaRascunho[]) => void };

export function Idiomas({ itens, erros, aoMudar }: Props) {
  return (
    <ListaEditavel
      nome="idiomas"
      titulo="Idiomas"
      ajuda="O nível de inglês entra na nota e nas respostas."
      vazio="Nenhum idioma ainda."
      textoDoBotao="Adicionar idioma"
      itens={itens}
      criar={novoIdioma}
      aoMudar={aoMudar}
    >
      {(idioma, id, mudar) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo nome={`${id}.nome`} rotulo="Idioma" erro={erros[`${id}.nome`]}>
            {(a) => <input {...a} value={idioma.nome} onChange={(e) => mudar({ nome: e.target.value })} />}
          </Campo>
          <Escolha
            id={`${id}.nivel`}
            rotulo="Nível"
            opcoes={NIVEIS}
            valor={idioma.nivel}
            aoMudar={(nivel) => mudar({ nivel })}
          />
        </div>
      )}
    </ListaEditavel>
  );
}
