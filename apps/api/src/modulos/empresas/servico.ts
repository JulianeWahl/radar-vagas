import {
  chaveDaEmpresa,
  vagasAbertasDaEmpresa,
  type Empresa,
  type EmpresaNaLista,
  type ResultadoAcompanhar,
  type Vaga,
} from '@radar/contratos';
import { ErroApi } from '../../infra/erros';
import type { ServicoCandidaturas } from '../candidaturas/servico';
import type { ServicoVagas } from '../vagas/servico';
import type { ArquivoEmpresas } from './arquivo';
import type { VagasDasEmpresas } from './vagas';

export type ServicoEmpresas = {
  listar(): Promise<EmpresaNaLista[]>;
  acompanhar(vagaId: number): Promise<ResultadoAcompanhar>;
};

/** Sistemas de recrutamento em que a página da empresa é o começo do link da vaga. */
const SISTEMAS: { nome: string; host: RegExp; partesDoCaminho: number }[] = [
  { nome: 'Gupy', host: /^[\w-]+\.gupy\.io$/, partesDoCaminho: 0 },
  { nome: 'InHire', host: /^[\w-]+\.inhire\.app$/, partesDoCaminho: 0 },
  { nome: 'Greenhouse', host: /^(job-boards|boards)\.greenhouse\.io$/, partesDoCaminho: 1 },
  { nome: 'Lever', host: /^jobs\.lever\.co$/, partesDoCaminho: 1 },
  { nome: 'Ashby', host: /^jobs\.ashbyhq\.com$/, partesDoCaminho: 1 },
];

/**
 * De onde a empresa publica, lido do link de candidatura da vaga.
 * Num sistema conhecido, o link vira a página de vagas da empresa. Fora deles, fica o próprio link da vaga, para conferir.
 */
export function ondePublicaPeloLink(urlCandidatura: string | null): Pick<Empresa, 'ondePublica' | 'link'> {
  if (!urlCandidatura) return { ondePublica: 'A conferir' };
  let url: URL;
  try {
    url = new URL(urlCandidatura);
  } catch {
    return { ondePublica: 'A conferir' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ondePublica: 'A conferir' };
  for (const sistema of SISTEMAS) {
    if (!sistema.host.test(url.hostname)) continue;
    const partes = url.pathname.split('/').filter(Boolean).slice(0, sistema.partesDoCaminho);
    if (partes.length < sistema.partesDoCaminho) break;
    return { ondePublica: sistema.nome, link: `${url.origin}/${partes.join('/')}` };
  }
  return { ondePublica: 'A conferir', link: url.toString() };
}

const corte = (texto: string, limite: number) => (texto.length > limite ? `${texto.slice(0, limite - 3).trimEnd()}...` : texto);

export function empresaDaVaga(vaga: Vaga): Empresa {
  if (!vaga.empresa?.trim()) {
    throw new ErroApi(400, 'VAGA_SEM_EMPRESA', 'A vaga não diz qual é a empresa. Edite a vaga ou acrescente a empresa no empresas.json.');
  }
  const cidade = vaga.local ?? (vaga.modelo === 'remoto' ? 'Remoto' : 'Não informada');
  const { ondePublica, link } = ondePublicaPeloLink(vaga.urlCandidatura);
  return {
    cidade: corte(cidade, 100),
    empresa: corte(vaga.empresa.trim(), 100),
    ondePublica,
    ...(link && { link }),
    observacao: corte(`Acompanhada a partir da vaga "${vaga.titulo}".`, 300),
  };
}

/**
 * curada: empresas.json, versionado. acompanhadas: dados/empresas-acompanhadas.json, fora do Git,
 * porque mostra onde a pessoa se candidatou. O botão só grava na segunda.
 */
export type ListasDeEmpresas = { curada: Pick<ArquivoEmpresas, 'ler'>; acompanhadas: ArquivoEmpresas };

/** A curada primeiro. Empresa que está nas duas aparece uma vez, com os dados da curada. */
function juntar(curada: Empresa[], acompanhadas: Empresa[]): Empresa[] {
  const naCurada = new Set(curada.map((e) => chaveDaEmpresa(e.empresa)));
  return [...curada, ...acompanhadas.filter((e) => !naCurada.has(chaveDaEmpresa(e.empresa)))];
}

export function criarServicoEmpresas(
  { curada, acompanhadas }: ListasDeEmpresas,
  vagas: Pick<ServicoVagas, 'detalhar'>,
  candidaturas: Pick<ServicoCandidaturas, 'listar'>,
  vagasAbertas: VagasDasEmpresas = { abertas: () => Promise.resolve([]) },
): ServicoEmpresas {
  return {
    async listar() {
      const [listaCurada, listaAcompanhadas, { itens }, abertas] = await Promise.all([
        curada.ler(),
        acompanhadas.ler(),
        candidaturas.listar({ cobrar: false }),
        vagasAbertas.abertas(),
      ]);
      const empresas = juntar(listaCurada, listaAcompanhadas);
      const porEmpresa = new Map<string, { total: number; ultima: string }>();
      for (const candidatura of itens) {
        if (!candidatura.empresa) continue;
        const chave = chaveDaEmpresa(candidatura.empresa);
        const data = candidatura.enviadaEm ?? candidatura.autorizadaEm;
        const antes = porEmpresa.get(chave);
        porEmpresa.set(chave, {
          total: (antes?.total ?? 0) + 1,
          ultima: antes && antes.ultima > data ? antes.ultima : data,
        });
      }
      return empresas.map((empresa) => {
        const feitas = porEmpresa.get(chaveDaEmpresa(empresa.empresa));
        return {
          ...empresa,
          candidaturas: feitas?.total ?? 0,
          ultimaCandidatura: feitas?.ultima ?? null,
          ...vagasAbertasDaEmpresa(empresa, abertas),
        };
      });
    },

    async acompanhar(vagaId) {
      const nova = empresaDaVaga(await vagas.detalhar(vagaId));
      const jaCurada = (await curada.ler()).find((e) => chaveDaEmpresa(e.empresa) === chaveDaEmpresa(nova.empresa));
      return jaCurada ? { empresa: jaCurada, nova: false } : acompanhadas.acrescentar(nova);
    },
  };
}
