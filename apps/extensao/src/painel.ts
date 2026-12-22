import './estilo.css';
import { esquemaNovaRespostaSalva } from '@radar/contratos';
import { buscarRecentes, ErroDoRadar, salvarResposta } from './api';
import { chaveDaAba, esquemaEstado, type CampoDoResultado, type Estado, type Mensagem } from './estado';

// Painel de uma aba só: o service worker abre com ?aba=<id> e grava o estado dela.
const parametro = new URLSearchParams(location.search).get('aba');
const aba = parametro ? Number(parametro) : Number.NaN;
const conteudo = buscar('conteudo');
const situacao = buscar('situacao');
let escolhendo = false;
let ultimoEstado: Estado | null = null;
// O foco estava no painel quando ele mudou: vai para o título assim que houver um.
let devolverFoco = false;

buscar('configuracoes').addEventListener('click', () => {
  chrome.runtime.openOptionsPage().catch(registrar);
});

if (!Number.isInteger(aba)) {
  mostrar({ tipo: 'erro', mensagem: 'Abra o painel pelo ícone do radar, com a página da vaga aberta.' });
} else {
  chrome.storage.session
    .get(chaveDaAba(aba))
    .then((lido) => mostrar(ler(lido[chaveDaAba(aba)])))
    .catch(registrar);
  chrome.storage.session.onChanged.addListener((mudancas) => {
    const mudanca = mudancas[chaveDaAba(aba)];
    if (mudanca) {
      escolhendo = false;
      mostrar(ler(mudanca.newValue));
    }
  });
}

function ler(valor: unknown): Estado | null {
  return esquemaEstado.safeParse(valor).data ?? null;
}

function pedir(candidaturaId?: number): void {
  const mensagem: Mensagem = candidaturaId === undefined ? { tipo: 'preencher', aba } : { tipo: 'preencher', aba, candidaturaId };
  chrome.runtime.sendMessage(mensagem).catch(registrar);
}

function mostrar(estado: Estado | null): void {
  ultimoEstado = estado;
  devolverFoco ||= conteudo.contains(document.activeElement);
  conteudo.replaceChildren(...desenhar(estado));
  situacao.textContent = resumo(estado);
  // O botão que tinha o foco sumiu: o foco vai para o título, e não para o começo da página.
  const titulo = conteudo.querySelector<HTMLElement>('h2');
  if (devolverFoco && titulo) {
    titulo.focus();
    devolverFoco = false;
  }
}

function resumo(estado: Estado | null): string {
  if (!estado) return '';
  switch (estado.tipo) {
    case 'carregando':
      return 'Procurando a candidatura desta vaga.';
    case 'aviso':
    case 'erro':
      return estado.mensagem;
    case 'escolher':
      return 'Não achei a candidatura desta página. Escolha uma na lista.';
    case 'enviada':
      return `Registrei como Enviada. Guardei uma cópia de ${contar(estado.campos, 'campo', 'campos')}.`;
    case 'pronto':
      if (estado.erroAoEnviar) return estado.erroAoEnviar;
      return `Preenchi ${contar(estado.resultado.preenchidos.length, 'campo', 'campos')}. ${contar(estado.resultado.faltando.length, 'campo ficou', 'campos ficaram')} para você.`;
  }
}

function desenhar(estado: Estado | null): Node[] {
  if (!estado) {
    return [paragrafo('Abra o formulário da vaga e clique no ícone do radar. Ele preenche o que souber, e você confere e envia.')];
  }
  if (escolhendo && estado.tipo === 'pronto') return desenharEscolha(estado.faltaEnviar, true);
  switch (estado.tipo) {
    case 'carregando':
      return [paragrafo('Procurando a candidatura desta vaga…', 'suave')];
    case 'aviso':
    case 'erro':
      return [
        caixa(estado.tipo === 'erro' ? 'perigo' : 'alerta', estado.tipo === 'erro' ? 'Não deu para preencher' : 'Atenção', estado.mensagem),
        botao('Tentar de novo', () => pedir(), 'secundario'),
      ];
    case 'escolher':
      return desenharEscolha(estado.faltaEnviar, false);
    case 'pronto':
      return desenharResultado(estado);
    case 'enviada':
      return desenharEnviada(estado);
  }
}

function desenharResultado(estado: Extract<Estado, { tipo: 'pronto' }>): Node[] {
  const { candidatura, resultado } = estado;
  const titulo = elemento('h2', { tabIndex: -1 }, candidatura.cargo);
  const empresa = paragrafo(candidatura.empresa ?? 'Empresa não informada', 'suave');
  const feito = paragrafo(`Preenchi ${contar(resultado.preenchidos.length, 'campo', 'campos')}. ${contar(resultado.faltando.length, 'campo ficou', 'campos ficaram')} para você.`);

  const faltando = elemento('section', { className: 'bloco' });
  faltando.append(elemento('h3', {}, `Falta preencher (${resultado.faltando.length})`));
  if (resultado.faltando.length === 0) {
    faltando.append(paragrafo('Nada ficou faltando nos campos que o radar reconheceu. Confira tudo mesmo assim.'));
  } else {
    faltando.append(
      paragrafo('Estes campos estão com borda amarela na página.', 'suave'),
      lista(resultado.faltando, 'falta', (campo, li) => abrirSalvar(campo, li, candidatura.id)),
    );
  }

  const preenchidos = elemento('details', { className: 'bloco' });
  preenchidos.append(
    elemento('summary', {}, `Preenchidos pelo radar (${resultado.preenchidos.length})`),
    paragrafo('Estes estão com borda verde.', 'suave'),
    lista(resultado.preenchidos, 'feito'),
  );

  const partes: Node[] = [titulo, empresa, feito, faltando, preenchidos];
  if (resultado.jaEscritos > 0) {
    const n = resultado.jaEscritos;
    partes.push(paragrafo(n === 1 ? '1 campo já tinha texto seu e ficou como estava.' : `${n} campos já tinham texto seu e ficaram como estavam.`, 'suave'));
  }
  partes.push(
    caixa('info', 'Você envia', 'Confira cada campo na página e envie no site. O radar não clica em Enviar, Próximo nem Candidatar-se. Depois de enviar, clique em Enviei.'),
  );
  if (estado.erroAoEnviar) partes.push(caixa('perigo', 'Não registrei o envio', estado.erroAoEnviar));
  partes.push(
    acoes(
      botao('Enviei', (origem) => confirmarEnvio(estado, origem), 'principal'),
      botao('Preencher de novo', () => pedir(candidatura.id), 'secundario'),
      botao('Usar outra candidatura', () => {
        escolhendo = true;
        mostrar(ultimoEstado);
      }, 'secundario'),
    ),
  );
  return partes;
}

function desenharEscolha(faltaEnviar: Extract<Estado, { tipo: 'escolher' }>['faltaEnviar'], podeVoltar: boolean): Node[] {
  const titulo = elemento('h2', { tabIndex: -1 }, 'Qual candidatura é esta?');
  if (faltaEnviar.length === 0) {
    return [
      titulo,
      paragrafo('Você não tem candidaturas em Falta enviar. No radar, clique em "Autorizar e abrir" numa vaga e volte para esta página.'),
      botao('Tentar de novo', () => pedir(), 'secundario'),
    ];
  }
  const formulario = elemento('form', { className: 'escolha' });
  const grupo = elemento('fieldset');
  grupo.append(elemento('legend', {}, 'Candidaturas em Falta enviar'));
  faltaEnviar.forEach((c, indice) => {
    const entrada = elemento('input', { type: 'radio', name: 'candidatura', value: String(c.id), required: true, checked: indice === 0 });
    const rotulo = elemento('label', { className: 'opcao' });
    const texto = elemento('span');
    texto.append(elemento('strong', {}, c.cargo), elemento('span', { className: 'suave' }, `${c.empresa ?? 'Empresa não informada'} · autorizada em ${data(c.autorizadaEm)}`));
    rotulo.append(entrada, texto);
    grupo.append(rotulo);
  });
  formulario.append(grupo, acoes(elemento('button', { type: 'submit', className: 'botao principal' }, 'Preencher com esta')));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const escolhida = new FormData(formulario).get('candidatura');
    if (typeof escolhida === 'string') pedir(Number(escolhida));
  });
  const partes: Node[] = [
    titulo,
    paragrafo(podeVoltar ? 'Escolha a candidatura certa para esta página.' : 'Não achei uma candidatura em Falta enviar com o link desta página.'),
    formulario,
  ];
  if (podeVoltar) {
    partes.push(botao('Voltar', () => {
      escolhendo = false;
      mostrar(ultimoEstado);
    }, 'secundario'));
  }
  return partes;
}

function desenharEnviada(estado: Extract<Estado, { tipo: 'enviada' }>): Node[] {
  const { candidatura, campos, daPagina, enviadaEm } = estado;
  return [
    elemento('h2', { tabIndex: -1 }, 'Candidatura enviada'),
    paragrafo(`${candidatura.cargo} · ${candidatura.empresa ?? 'Empresa não informada'}`, 'suave'),
    paragrafo(`Registrei como Enviada em ${data(enviadaEm)}, com a cópia de ${contar(campos, 'campo', 'campos')} do formulário.`),
    ...(daPagina ? [] : [paragrafo('O formulário não estava mais na página, então a cópia é a do último preenchimento.', 'suave')]),
    paragrafo('Veja a candidatura e a cópia em Candidaturas, no radar.'),
  ];
}

let conferindoEnvio = false;

// Igual ao Enviei do site: se você já enviou para a mesma empresa nos últimos 30 dias, pergunta antes.
function confirmarEnvio(estado: Extract<Estado, { tipo: 'pronto' }>, origem: HTMLButtonElement): void {
  if (conferindoEnvio) return;
  conferindoEnvio = true;
  origem.setAttribute('aria-disabled', 'true');
  origem.textContent = 'Conferindo...';
  const enviar = () => chrome.runtime.sendMessage({ tipo: 'enviei', aba, candidaturaId: estado.candidatura.id } satisfies Mensagem);
  buscarRecentes(estado.candidatura.vagaId)
    .then(({ recentes }) => recentes.filter((c) => c.id !== estado.candidatura.id && c.enviadaEm !== null))
    .then(
      (enviadas) => {
        if (enviadas.length === 0) return enviar();
        perguntar(
          'Você já enviou candidatura para esta empresa nos últimos 30 dias:',
          enviadas.map((c) => `${c.cargo}, enviada em ${data(c.enviadaEm ?? c.autorizadaEm)}`),
          estado,
          enviar,
          origem,
        );
        return undefined;
      },
      (erro: unknown) => {
        if (!(erro instanceof ErroDoRadar)) registrar(erro);
        perguntar('Não deu para conferir se você já enviou para esta empresa nos últimos 30 dias.', [], estado, enviar, origem);
      },
    )
    .catch(registrar)
    .finally(() => {
      conferindoEnvio = false;
    });
}

function perguntar(
  aviso: string,
  itens: string[],
  estado: Extract<Estado, { tipo: 'pronto' }>,
  enviar: () => Promise<unknown>,
  origem: HTMLButtonElement,
): void {
  const dialogo = elemento('dialog', { className: 'dialogo' });
  dialogo.setAttribute('aria-labelledby', 'titulo-dialogo');
  const lista = elemento('ul', { className: 'lista' });
  lista.append(...itens.map((item) => elemento('li', {}, item)));
  const fechar = () => {
    dialogo.close();
    dialogo.remove();
    origem.removeAttribute('aria-disabled');
    origem.textContent = 'Enviei';
    origem.focus();
  };
  dialogo.append(
    elemento('h2', { id: 'titulo-dialogo' }, 'Enviei'),
    caixa('alerta', 'Atenção', aviso),
    ...(itens.length > 0 ? [lista] : []),
    paragrafo(`Registrar o envio de ${estado.candidatura.cargo} mesmo assim?`),
    acoes(
      botao('Registrar envio', () => {
        dialogo.close();
        dialogo.remove();
        enviar().catch(registrar);
      }, 'principal'),
      botao('Cancelar', fechar, 'secundario'),
    ),
  );
  dialogo.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    fechar();
  });
  document.body.append(dialogo);
  dialogo.showModal();
}

// Pequenos construtores de elementos. Texto sempre por textContent: nada da página vira HTML aqui.
function elemento<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  propriedades: Partial<HTMLElementTagNameMap[K]> = {},
  texto?: string,
): HTMLElementTagNameMap[K] {
  const criado = Object.assign(document.createElement(tag), propriedades);
  if (texto !== undefined) criado.textContent = texto;
  return criado;
}

function paragrafo(texto: string, classe = ''): HTMLParagraphElement {
  return elemento('p', { className: classe }, texto);
}

function lista(
  campos: CampoDoResultado[],
  classe: string,
  aoSalvar?: (campo: CampoDoResultado, li: HTMLLIElement) => void,
): HTMLUListElement {
  const ul = elemento('ul', { className: `lista ${classe}` });
  for (const campo of campos) {
    const li = elemento('li', {}, campo.rotulo);
    if (campo.motivo) li.append(elemento('span', { className: 'detalhe' }, campo.motivo));
    if (aoSalvar && campo.podeSalvar) {
      const abrir = elemento('button', { type: 'button', className: 'link pequeno' }, 'Salvar no meu perfil');
      abrir.append(elemento('span', { className: 'so-leitor' }, `: ${campo.rotulo}`));
      abrir.addEventListener('click', () => aoSalvar(campo, li));
      li.append(abrir);
    }
    ul.append(li);
  }
  return ul;
}

let formularios = 0;

// Você escreve a resposta uma vez: ela vai para o Perfil do radar e é preenchida agora e nas próximas vagas.
function abrirSalvar({ rotulo }: CampoDoResultado, li: HTMLLIElement, candidaturaId: number): void {
  const aberto = li.querySelector<HTMLTextAreaElement>('form textarea');
  if (aberto) {
    aberto.focus();
    return;
  }
  const id = `resposta-${++formularios}`;
  const formulario = elemento('form', { className: 'salvar', noValidate: true });
  const texto = elemento('textarea', { id, name: 'texto', rows: 4, maxLength: 5000 });
  const dica = elemento('p', { id: `${id}-dica`, className: 'dica' }, 'Fica no Perfil do radar, onde você pode editar ou apagar.');
  const erro = elemento('p', { id: `${id}-erro`, className: 'erro-campo' });
  texto.setAttribute('aria-describedby', `${dica.id} ${erro.id}`);
  const salvar = elemento('button', { type: 'submit', className: 'botao principal' }, 'Salvar e preencher');
  const cancelar = botao('Cancelar', () => {
    formulario.remove();
    li.querySelector<HTMLButtonElement>('button')?.focus();
  }, 'secundario');
  formulario.append(elemento('label', { htmlFor: id, className: 'campo' }, `Sua resposta para "${rotulo}"`), texto, dica, erro, acoes(salvar, cancelar));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (salvar.getAttribute('aria-disabled') === 'true') return;
    const nova = esquemaNovaRespostaSalva.safeParse({ pergunta: rotulo, texto: texto.value });
    if (!nova.success) {
      erro.textContent = nova.error.issues[0]?.message ?? 'Confira a resposta.';
      texto.setAttribute('aria-invalid', 'true');
      texto.focus();
      return;
    }
    salvar.setAttribute('aria-disabled', 'true');
    salvar.textContent = 'Salvando...';
    salvarResposta(nova.data)
      .then(() => {
        situacao.textContent = 'Resposta salva no seu perfil. Preenchendo de novo.';
        devolverFoco = true;
        pedir(candidaturaId);
      })
      .catch((motivo: unknown) => {
        if (!(motivo instanceof ErroDoRadar)) registrar(motivo);
        erro.textContent = motivo instanceof ErroDoRadar ? motivo.message : 'Não consegui salvar. Tente de novo.';
        salvar.removeAttribute('aria-disabled');
        salvar.textContent = 'Salvar e preencher';
        texto.focus();
      });
  });
  li.append(formulario);
  texto.focus();
}

function caixa(tom: 'perigo' | 'alerta' | 'info', titulo: string, texto: string): HTMLElement {
  const div = elemento('div', { className: `caixa ${tom}` });
  div.append(elemento('strong', {}, titulo), paragrafo(texto));
  return div;
}

function botao(
  texto: string,
  acao: (botao: HTMLButtonElement) => void,
  estilo: 'principal' | 'secundario',
): HTMLButtonElement {
  const criado = elemento('button', { type: 'button', className: `botao ${estilo}` }, texto);
  criado.addEventListener('click', () => acao(criado));
  return criado;
}

function acoes(...botoes: HTMLElement[]): HTMLDivElement {
  const div = elemento('div', { className: 'acoes' });
  div.append(...botoes);
  return div;
}

function contar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

function data(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR');
}

function buscar(id: string): HTMLElement {
  const achado = document.getElementById(id);
  if (!achado) throw new Error(`Falta o elemento #${id} no painel.`);
  return achado;
}

function registrar(erro: unknown): void {
  console.error('Preencher com o radar:', erro);
}
