import { Campo } from '../ui/Campo';
import { Escolha } from './Escolha';
import { ListaEditavel } from './ListaEditavel';
import { GRUPOS } from './opcoes';
import { novaHabilidade, type Erros, type HabilidadeRascunho } from './rascunho';

type Props = { itens: HabilidadeRascunho[]; erros: Erros; aoMudar: (itens: HabilidadeRascunho[]) => void };

export function Habilidades({ itens, erros, aoMudar }: Props) {
  return (
    <ListaEditavel
      nome="habilidades"
      titulo="Habilidades"
      ajuda="Entram na nota e nas respostas. Marque como foco as tecnologias com que você quer trabalhar."
      vazio="Nenhuma habilidade ainda."
      textoDoBotao="Adicionar habilidade"
      itens={itens}
      criar={novaHabilidade}
      aoMudar={aoMudar}
    >
      {(habilidade, id, mudar) => (
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <Campo nome={`${id}.nome`} rotulo="Nome" erro={erros[`${id}.nome`]}>
            {(a) => <input {...a} value={habilidade.nome} onChange={(e) => mudar({ nome: e.target.value })} />}
          </Campo>
          <Campo nome={`${id}.sinonimos`} rotulo="Outros nomes, com vírgulas" erro={erros[`${id}.sinonimos`]}>
            {(a) => <input {...a} value={habilidade.sinonimos} onChange={(e) => mudar({ sinonimos: e.target.value })} />}
          </Campo>
          <Escolha
            id={`${id}.grupo`}
            rotulo="Grupo"
            opcoes={GRUPOS}
            valor={habilidade.grupo}
            aoMudar={(grupo) => mudar({ grupo })}
          />
          <label className="flex items-center gap-2 py-2">
            <input type="checkbox" checked={habilidade.foco} onChange={(e) => mudar({ foco: e.target.checked })} />
            Foco
          </label>
        </div>
      )}
    </ListaEditavel>
  );
}
