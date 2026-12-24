import { NOME_DO_SITE_DE_BUSCA, urlDaBusca } from '@radar/contratos';
import { Botao } from '../ui/Botao';
import { Campo } from '../ui/Campo';
import { Escolha } from './Escolha';
import { ListaEditavel } from './ListaEditavel';
import { buscasPadrao, novaBusca, type BuscaRascunho, type Erros } from './rascunho';

type Props = { itens: BuscaRascunho[]; erros: Erros; aoMudar: (itens: BuscaRascunho[]) => void };

export function BuscasRapidas({ itens, erros, aoMudar }: Props) {
  return (
    <div>
      <ListaEditavel
        nome="buscasRapidas"
        titulo="Buscas rápidas"
        ajuda="Os botões do Top 10. Cada um só abre a busca numa aba nova do seu navegador: o radar não lê essas páginas."
        vazio="Nenhuma busca. A seção some do Top 10."
        textoDoBotao="Adicionar busca"
        itens={itens}
        criar={novaBusca}
        aoMudar={aoMudar}
      >
        {(busca, id, mudar) => (
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo nome={`${id}.nome`} rotulo="Texto do botão" erro={erros[`${id}.nome`]}>
              {(a) => <input {...a} value={busca.nome} onChange={(e) => mudar({ nome: e.target.value })} />}
            </Campo>
            <Escolha id={`${id}.site`} rotulo="Onde buscar" opcoes={NOME_DO_SITE_DE_BUSCA} valor={busca.site} aoMudar={(site) => mudar({ site })} />
            <Campo nome={`${id}.termos`} rotulo="Termos" erro={erros[`${id}.termos`]}>
              {(a) => <input {...a} value={busca.termos} onChange={(e) => mudar({ termos: e.target.value })} />}
            </Campo>
            {busca.termos.trim() !== '' && (
              <a
                href={urlDaBusca(busca)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-destaque underline underline-offset-4 sm:col-span-3"
              >
                Testar esta busca<span className="sr-only"> (nova aba)</span>
              </a>
            )}
          </div>
        )}
      </ListaEditavel>
      <Botao variante="fantasma" className="mt-2" onClick={() => aoMudar(buscasPadrao())}>
        Voltar às buscas padrão
      </Botao>
    </div>
  );
}
