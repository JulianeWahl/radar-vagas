import type { VagaResumo } from '@radar/contratos';
import { ArrowLeft, Inbox, Plus, RefreshCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CartaoVaga } from '../componentes/CartaoVaga';
import { AnelNota } from '../componentes/ui/AnelNota';
import { Aviso } from '../componentes/ui/Aviso';
import { Badge } from '../componentes/ui/Badge';
import { Botao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Campo } from '../componentes/ui/Campo';
import { Cartao } from '../componentes/ui/Cartao';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { EstadoVazio } from '../componentes/ui/EstadoVazio';
import { Modal } from '../componentes/ui/Modal';
import { Select } from '../componentes/ui/Select';
import { Tabela } from '../componentes/ui/Tabela';

type Tema = 'claro' | 'escuro';

// As classes ficam escritas por inteiro para o Tailwind encontrá-las no código.
const CORES = [
  { nome: 'fundo', classe: 'bg-fundo', uso: 'Fundo da página' },
  { nome: 'superficie', classe: 'bg-superficie', uso: 'Cards e campos' },
  { nome: 'superficie-suave', classe: 'bg-superficie-suave', uso: 'Etiquetas e blocos internos' },
  { nome: 'texto', classe: 'bg-texto', uso: 'Texto principal' },
  { nome: 'texto-suave', classe: 'bg-texto-suave', uso: 'Texto de apoio' },
  { nome: 'borda', classe: 'bg-borda', uso: 'Divisórias e cards' },
  { nome: 'borda-forte', classe: 'bg-borda-forte', uso: 'Borda de campo (3:1)' },
  { nome: 'destaque', classe: 'bg-destaque', uso: 'Ação principal e links' },
  { nome: 'destaque-suave', classe: 'bg-destaque-suave', uso: 'Item ativo do menu' },
  { nome: 'sucesso', classe: 'bg-sucesso', uso: 'Deu certo, nota ótima' },
  { nome: 'alerta', classe: 'bg-alerta', uso: 'Atenção, nota boa' },
  { nome: 'perigo', classe: 'bg-perigo', uso: 'Erro e pontos perdidos' },
  { nome: 'info', classe: 'bg-info', uso: 'Informação neutra' },
] as const;

const ESCALA = [
  { classe: 'font-titulo text-3xl', nome: 'text-3xl · 34 px · títulos de tela' },
  { classe: 'font-titulo text-2xl', nome: 'text-2xl · 28 px' },
  { classe: 'font-titulo text-xl', nome: 'text-xl · 23 px · título de card' },
  { classe: 'text-lg', nome: 'text-lg · 19 px' },
  { classe: 'text-base', nome: 'text-base · 16 px · texto' },
  { classe: 'text-sm', nome: 'text-sm · 14 px · dados e etiquetas' },
  { classe: 'text-xs', nome: 'text-xs · 13 px · selos' },
] as const;

const ESPACOS = [
  { classe: 'w-1', nome: '1 · 4 px' },
  { classe: 'w-2', nome: '2 · 8 px' },
  { classe: 'w-3', nome: '3 · 12 px' },
  { classe: 'w-4', nome: '4 · 16 px' },
  { classe: 'w-6', nome: '6 · 24 px' },
  { classe: 'w-8', nome: '8 · 32 px' },
  { classe: 'w-12', nome: '12 · 48 px' },
] as const;

const agora = new Date().toISOString();
const VAGA_DEMO: VagaResumo = {
  id: 0,
  fonte: 'frontendbr',
  url: 'https://example.com/vaga-ficticia',
  urlCandidatura: 'https://example.com/vaga-ficticia/candidatura',
  titulo: 'Desenvolvedora Front-end Júnior',
  empresa: 'Loja Exemplo',
  local: 'Remoto, Brasil',
  modelo: 'remoto',
  niveis: ['junior'],
  tags: [],
  resumida: false,
  publicadaEm: agora,
  criadaEm: agora,
  encerradaEm: null,
  situacao: 'nova',
  candidaturaId: null,
  candidaturaStatus: null,
  motivoPulo: null,
  salario: 'R$ 4.000 a R$ 5.000',
  pais: 'Brasil',
  grupo: 'loja-exemplo',
  repetidaDe: null,
  origens: [],
  nota: 82,
  motivos: [
    { texto: 'Ponto de partida', pontos: 26 },
    { texto: 'Nível júnior', pontos: 26 },
    { texto: 'Pede React e TypeScript, você tem', pontos: 14 },
    { texto: 'Centrada em React, seu foco', pontos: 9 },
    { texto: 'Remoto e aceita o Brasil', pontos: 9 },
    { texto: 'Publicada hoje', pontos: 5 },
    { texto: 'Pede inglês avançado', pontos: -13 },
  ],
  avisos: ['Vaga fictícia, só para mostrar o card'],
  descarte: null,
  afirmativaParaVoce: null,
  plenoPossivel: false,
  maisNoGrupo: 0,
};

const SECOES: { id: string; titulo: string; descricao: string; exemplo: (tema: Tema) => ReactNode }[] = [
  {
    id: 'cores',
    titulo: 'Cores',
    descricao: 'Cada cor tem um nome de uso, e o mesmo nome vale nos dois temas. Os pares de texto e fundo passam de 4,5:1.',
    exemplo: () => (
      <ul className="grid gap-3 sm:grid-cols-2">
        {CORES.map((cor) => (
          <li key={cor.nome} className="flex items-center gap-3">
            <span className={`size-10 shrink-0 rounded-campo border border-borda ${cor.classe}`} />
            <span className="min-w-0 text-sm">
              <code className="font-semibold">{cor.nome}</code>
              <span className="block text-texto-suave">{cor.uso}</span>
            </span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'tipografia',
    titulo: 'Tipografia',
    descricao: 'Fraunces nos títulos e Source Sans 3 no texto, numa escala de razão 1,2.',
    exemplo: () => (
      <ul className="grid gap-3">
        {ESCALA.map((nivel) => (
          <li key={nivel.nome}>
            <span className={`block font-semibold ${nivel.classe}`}>Radar de Vagas</span>
            <span className="text-xs text-texto-suave">{nivel.nome}</span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'medidas',
    titulo: 'Espaçamento, raio e sombra',
    descricao: 'Toda medida é múltiplo de 4 px. Três raios e duas sombras.',
    exemplo: () => (
      <div className="grid gap-6">
        <ul className="grid gap-2">
          {ESPACOS.map((espaco) => (
            <li key={espaco.nome} className="flex items-center gap-3 text-sm">
              <span className={`h-4 rounded-sm bg-destaque ${espaco.classe}`} />
              <code>{espaco.nome}</code>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="grid size-20 place-items-center rounded-campo border border-borda-forte bg-superficie">campo</span>
          <span className="grid size-20 place-items-center rounded-cartao border border-borda-forte bg-superficie">cartao</span>
          <span className="grid h-10 w-24 place-items-center self-center rounded-pilula border border-borda-forte bg-superficie">pilula</span>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="grid h-16 w-32 place-items-center rounded-cartao bg-superficie shadow-cartao">shadow-cartao</span>
          <span className="grid h-16 w-32 place-items-center rounded-cartao bg-superficie shadow-elevada">shadow-elevada</span>
        </div>
      </div>
    ),
  },
  {
    id: 'botoes',
    titulo: 'Botão',
    descricao: 'Cinco variantes e dois tamanhos. Ocupado usa aria-disabled: continua no Tab e o leitor de tela avisa.',
    exemplo: () => (
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Botao variante="principal">Principal</Botao>
          <Botao variante="secundario">Secundário</Botao>
          <Botao variante="fantasma">Fantasma</Botao>
          <Botao variante="perigo">Perigo</Botao>
          <Botao variante="link">Link</Botao>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Botao variante="principal" tamanho="pequeno">
            <Plus aria-hidden="true" className="size-4" />
            Pequeno
          </Botao>
          <Botao tamanho="pequeno">Pequeno</Botao>
          <Botao variante="principal" aria-disabled="true">
            <RefreshCw aria-hidden="true" className="size-4" />
            Ocupado
          </Botao>
        </div>
      </div>
    ),
  },
  {
    id: 'campos',
    titulo: 'Campo de texto e Select',
    descricao: 'Rótulo, ajuda e erro ligados ao campo. O Select é o nativo, com a seta desenhada por cima.',
    exemplo: (tema) => (
      <div className="grid gap-4">
        <Campo nome={`ds-${tema}-nome`} rotulo="Nome" ajuda="Como aparece nas respostas.">
          {(atributos) => <input {...atributos} type="text" defaultValue="Juliane Demo" autoComplete="off" />}
        </Campo>
        <Campo nome={`ds-${tema}-email`} rotulo="E-mail" erro="Confira o e-mail: falta o @.">
          {(atributos) => <input {...atributos} type="email" defaultValue="juliane.exemplo.com" autoComplete="off" />}
        </Campo>
        <Campo nome={`ds-${tema}-idioma`} rotulo="Idioma do currículo">
          {(atributos) => (
            <Select {...atributos} defaultValue="pt">
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
            </Select>
          )}
        </Campo>
      </div>
    ),
  },
  {
    id: 'cards',
    titulo: 'Card',
    descricao: 'A superfície de tudo o que é um item: vaga, candidatura, empresa. Abaixo, o card de vaga com dados fictícios.',
    exemplo: () => (
      <div className="grid gap-4">
        <Cartao>
          <p className="font-titulo text-lg font-semibold">Card simples</p>
          <p className="mt-1 text-texto-suave">Borda, raio de cartão e sombra.</p>
        </Cartao>
        <CartaoVaga vaga={VAGA_DEMO} ocupada={false} aoPular={() => undefined} aoDesfazer={() => undefined} />
      </div>
    ),
  },
  {
    id: 'badges',
    titulo: 'Badge',
    descricao: 'Etiqueta curta. O texto diz o que é; a cor só reforça.',
    exemplo: () => (
      <div className="flex flex-wrap gap-2">
        <Badge>Falta enviar</Badge>
        <Badge tom="info">Enviada</Badge>
        <Badge tom="destaque">Entrevista</Badge>
        <Badge tom="sucesso">Oferta</Badge>
        <Badge tom="alerta">Cobrar</Badge>
        <Badge tom="perigo">Recusada</Badge>
      </div>
    ),
  },
  {
    id: 'nota',
    titulo: 'Selo de nota',
    descricao: 'O anel enche conforme a nota e a cor vem da faixa: ótima de 80 a 100, boa de 60 a 79, baixa abaixo de 60. O leitor de tela ouve "Nota 82 de 100, ótima".',
    exemplo: () => (
      <div className="flex flex-wrap items-end gap-6">
        {[100, 82, 64, 41, 8].map((nota) => (
          <AnelNota key={nota} nota={nota} />
        ))}
        <AnelNota nota={97} tamanho="grande" />
      </div>
    ),
  },
  {
    id: 'tabela',
    titulo: 'Tabela',
    descricao: 'Tabela de verdade, com caption e th. No celular, rola dentro da própria caixa.',
    exemplo: () => (
      <Tabela legenda="Última coleta (fictícia)">
        <thead>
          <tr>
            <th scope="col">Fonte</th>
            <th scope="col">Novas</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">frontendbr</th>
            <td>12</td>
            <td>
              <Badge tom="sucesso">Ok</Badge>
            </td>
          </tr>
          <tr>
            <th scope="row">backend-br</th>
            <td>4</td>
            <td>
              <Badge tom="alerta">Com aviso</Badge>
            </td>
          </tr>
          <tr>
            <th scope="row">Jobicy</th>
            <td>0</td>
            <td>
              <Badge tom="perigo">Falhou</Badge>
            </td>
          </tr>
        </tbody>
      </Tabela>
    ),
  },
  {
    id: 'modal',
    titulo: 'Modal',
    descricao: 'O <dialog> do navegador: prende o foco, fecha com Esc e devolve o foco ao botão que abriu.',
    exemplo: (tema) => <ExemploModal tema={tema} />,
  },
  {
    id: 'avisos',
    titulo: 'Aviso (toast)',
    descricao: 'Mensagem de resultado. Não some sozinha. Nas telas fica no lugar; flutuante, vira toast.',
    exemplo: (tema) => <ExemploAvisos tema={tema} />,
  },
  {
    id: 'vazio',
    titulo: 'Estado vazio',
    descricao: 'Diz por que a lista está vazia e qual é o próximo passo.',
    exemplo: () => (
      <EstadoVazio icone={Inbox} titulo="A fila está vazia." acao={<Botao variante="principal">Buscar vagas novas</Botao>}>
        Busque vagas novas ou adicione uma.
      </EstadoVazio>
    ),
  },
  {
    id: 'esqueleto',
    titulo: 'Skeleton de carregamento',
    descricao: 'A forma do conteúdo enquanto ele chega. O leitor de tela ouve só "Carregando...", e o pulso para com "reduzir movimento".',
    exemplo: () => (
      <div className="grid gap-6">
        <Esqueleto rotulo="Exemplo de carregamento de vagas" quantidade={1} />
        <Esqueleto rotulo="Exemplo de carregamento de texto" forma="linhas" quantidade={4} />
      </div>
    ),
  },
  {
    id: 'cabecalho',
    titulo: 'Cabeçalho de página',
    descricao: 'O título de toda tela, com espaço para voltar, descrição e ações. Aqui num nível abaixo, para a página ter um só h1.',
    exemplo: () => (
      <CabecalhoPagina
        nivel={3}
        titulo="Fila de vagas"
        descricao="85 vagas, da maior nota para a menor."
        antes={
          <span className="inline-flex items-center gap-1.5 font-medium text-destaque">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Voltar
          </span>
        }
        acoes={<Botao variante="principal">Buscar vagas novas</Botao>}
      />
    ),
  },
];

export function DesignSystem() {
  return (
    <>
      <title>Design System - Radar de Vagas</title>
      <CabecalhoPagina
        titulo="Design System"
        descricao="Os tokens e os componentes do radar, cada um nos temas claro e escuro, lado a lado. Os dados são fictícios."
      />
      <nav aria-label="Seções do design system" className="flex flex-wrap gap-x-4 gap-y-1">
        {SECOES.map((secao) => (
          <a key={secao.id} href={`#${secao.id}`} className="text-destaque underline underline-offset-4">
            {secao.titulo}
          </a>
        ))}
      </nav>
      {SECOES.map((secao) => (
        <section key={secao.id} aria-labelledby={secao.id} className="mt-12">
          <h2 id={secao.id} tabIndex={-1} className="scroll-mt-4 text-2xl font-semibold">
            {secao.titulo}
          </h2>
          <p className="mt-1 max-w-prose text-texto-suave">{secao.descricao}</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {(['claro', 'escuro'] as const).map((tema) => (
              // O tema é forçado só neste trecho: os tokens leem o color-scheme do elemento.
              <div key={tema} data-tema={tema} className="min-w-0 rounded-cartao border border-borda bg-fundo p-5 text-texto">
                <p className="mb-4 text-xs font-semibold tracking-wide text-texto-suave uppercase">Tema {tema}</p>
                {secao.exemplo(tema)}
              </div>
            ))}
          </div>
        </section>
      ))}
      <p className="mt-12 text-sm text-texto-suave">
        Os componentes ficam em <code>apps/web/src/componentes/ui</code> e os tokens em <code>apps/web/src/estilos/tokens.css</code>.{' '}
        <Link to="/fila" className="text-destaque underline underline-offset-4">
          Voltar para a fila
        </Link>
      </p>
    </>
  );
}

function ExemploModal({ tema }: { tema: Tema }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Botao variante="principal" onClick={() => setAberto(true)}>
        Abrir modal
      </Botao>
      <Modal
        aberto={aberto}
        titulo={`Pular esta vaga? (tema ${tema})`}
        aoFechar={() => setAberto(false)}
        acoes={
          <>
            <Botao variante="fantasma" onClick={() => setAberto(false)}>
              Cancelar
            </Botao>
            <Botao variante="principal" onClick={() => setAberto(false)}>
              Pular
            </Botao>
          </>
        }
      >
        <p>Exemplo fictício: nada é salvo. Esc ou "Fechar" também fecham.</p>
      </Modal>
    </>
  );
}

function ExemploAvisos({ tema }: { tema: Tema }) {
  const [toast, setToast] = useState(false);
  return (
    <div className="grid gap-3">
      <Aviso tom="sucesso">Vaga pulada: Desenvolvedora Front-end Júnior.</Aviso>
      <Aviso tom="info">A coleta roda uma vez a cada 6 horas.</Aviso>
      <Aviso tom="alerta">Sem novidade há 9 dias: hora de cobrar.</Aviso>
      <Aviso tom="perigo">A API não respondeu como esperado.</Aviso>
      <div className="mt-2">
        <Botao onClick={() => setToast(!toast)} aria-expanded={toast}>
          {toast ? 'Esconder o toast' : 'Mostrar como toast'}
        </Botao>
      </div>
      <div aria-live="polite">
        {toast && (
          <Aviso tom="sucesso" flutuante>
            Toast do tema {tema}.{' '}
            <button type="button" onClick={() => setToast(false)} className="cursor-pointer font-semibold underline underline-offset-4">
              Fechar
            </button>
          </Aviso>
        )}
      </div>
    </div>
  );
}
