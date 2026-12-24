import { BUSCAS_PADRAO, NOME_DO_SITE_DE_BUSCA, urlDaBusca, type BuscaRapida, type SiteDeBusca } from '@radar/contratos';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Search } from 'lucide-react';
import { useId } from 'react';
import { Link } from 'react-router';
import { lerPerfil } from '../api/perfil';
import { estiloDeBotao } from './ui/Botao';
import { Cartao } from './ui/Cartao';

/** Botões que só abrem uma busca pronta numa aba nova. O radar não lê nem raspa essas páginas. */
export function BuscasRapidasDoTop() {
  const titulo = useId();
  const perfil = useQuery({ queryKey: ['buscas-rapidas'], queryFn: lerPerfil });
  // Enquanto carrega, ou se falhar, valem as buscas padrão: os botões não dependem da API.
  const buscas: BuscaRapida[] = perfil.data?.perfil?.buscasRapidas ?? BUSCAS_PADRAO;
  if (buscas.length === 0) return null;
  const porSite = Object.keys(NOME_DO_SITE_DE_BUSCA)
    .map((site) => [site as SiteDeBusca, buscas.filter((b) => b.site === site)] as const)
    .filter(([, lista]) => lista.length > 0);

  return (
    <Cartao como="section" aria-labelledby={titulo} className="mt-8">
      <h2 id={titulo} className="flex items-center gap-2 text-xl">
        <Search aria-hidden="true" className="size-5 text-destaque" />
        Buscas rápidas
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Cada botão abre a busca numa aba nova do seu navegador, já filtrada. O radar não entra nesses sites.{' '}
        <strong className="font-medium text-texto">Achou uma vaga boa? Cole o texto ou o print em </strong>
        <Link to="/analisar" className="font-medium text-destaque underline underline-offset-4">
          Analisar vaga
        </Link>
        . Os termos mudam no <Link to="/perfil" className="underline underline-offset-4">Perfil</Link>.
      </p>
      <div className="mt-4 grid gap-4">
        {porSite.map(([site, lista]) => (
          <div key={site}>
            <h3 className="text-sm font-semibold">{NOME_DO_SITE_DE_BUSCA[site]}</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {lista.map((busca, i) => (
                <li key={`${busca.nome}-${i}`}>
                  <a
                    href={urlDaBusca(busca)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${estiloDeBotao({ variante: 'secundario', tamanho: 'pequeno' })} inline-flex items-center gap-1.5`}
                  >
                    {busca.nome}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                    <span className="sr-only"> (nova aba)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Cartao>
  );
}
