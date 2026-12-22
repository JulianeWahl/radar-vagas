import { esquemaPerfil } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { lerIdioma } from './leitura';
import { gerarRespostas } from './respostas';

const dados = {
  nome: 'Juliane Demo',
  anosExperiencia: null,
  email: 'juliane.demo@example.com',
  github: 'https://example.com/juliane-demo',
  apresentacaoPt: 'Sou a Juliane.',
  habilidades: [
    { nome: 'React', grupo: 'principal' as const, foco: true },
    { nome: 'Python', grupo: 'complementar' as const },
    { nome: 'Java', grupo: 'basica' as const },
    { nome: 'Docker', grupo: 'complementar' as const },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'intermediario' as const }],
  experiencias: [
    {
      tipo: 'emprego' as const,
      nome: 'Loja',
      papelPt: 'Dev front-end',
      papelEn: 'Front-end dev',
      inicio: '2025-10',
      fim: '2026-02',
      descricaoPt: 'Telas de pedido.',
      descricaoEn: 'Order screens.',
      habilidades: ['React'],
    },
    { tipo: 'projeto_pessoal' as const, nome: 'Agenda', inicio: '2026-03', descricaoPt: 'Lista de tarefas.', habilidades: ['React', 'Java'] },
    { tipo: 'curso' as const, nome: 'Curso X', descricaoPt: 'Introdução.', habilidades: ['Python'] },
  ],
};
const juliane = esquemaPerfil.parse(dados);
const vaga = { titulo: 'Dev React', tags: ['Java'], descricao: 'Usamos Python, Docker e Kotlin.' };

function responder(pergunta: string, idioma: 'pt' | 'en' = 'pt', perfil = juliane, alvo = vaga) {
  const resposta = gerarRespostas(alvo, perfil, idioma).find((r) => r.pergunta === pergunta);
  if (!resposta) throw new Error(`Sem a pergunta ${pergunta}`);
  return { texto: resposta.texto, falta: resposta.falta };
}

it('faz as perguntas padrão e uma por tecnologia citada', () => {
  expect(gerarRespostas(vaga, juliane, 'pt').map((r) => r.titulo)).toEqual([
    'Apresentação',
    'Por que esta vaga',
    'Experiência com React',
    'Experiência com Python',
    'Experiência com Java',
    'Experiência com Docker',
    'Experiência com Kotlin',
    'Pretensão salarial',
    'Disponibilidade',
    'Inglês',
    'Modelo de trabalho',
    'Contato e links',
  ]);
});

describe('dado ausente fica em branco e diz o que falta', () => {
  it.each([
    ['pretensao', 'pt', 'O perfil ainda não tem este dado.'],
    ['apresentacao', 'en', 'O perfil não tem este texto em inglês.'],
    ['experiencia:Docker', 'pt', 'O perfil não diz onde você usou Docker.'],
    ['experiencia:Kotlin', 'en', 'Kotlin não está no seu perfil.'],
  ] as const)('%s em %s', (pergunta, idioma, falta) => {
    expect(responder(pergunta, idioma)).toEqual({ texto: '', falta });
  });

  it('não supõe o nível de inglês', () => {
    expect(responder('ingles', 'pt', { ...juliane, idiomas: [] })).toEqual({
      texto: '',
      falta: 'O perfil não diz o seu nível de inglês.',
    });
  });

  it('um perfil vazio não gera nenhum texto', () => {
    const vazio = esquemaPerfil.parse({ nome: 'Juliane', anosExperiencia: null, habilidades: [], idiomas: [] });
    const respostas = gerarRespostas(vaga, vazio, 'pt');
    expect(respostas.every((r) => r.texto === '' && r.falta !== null)).toBe(true);
  });
});

describe('experiência', () => {
  it('diz o tipo de cada uso e não calcula a duração', () => {
    expect(responder('experiencia:React')).toEqual({
      texto:
        'Usei React em:\n' +
        '- Loja, Dev front-end (emprego, 10/2025 a 02/2026): Telas de pedido.\n' +
        '- Agenda (projeto pessoal, desde 03/2026): Lista de tarefas.',
      falta: null,
    });
  });

  it('em inglês, avisa qual descrição falta em vez de usar a portuguesa', () => {
    expect(responder('experiencia:React', 'en')).toEqual({
      texto:
        'I have used React in:\n' +
        '- Loja, Front-end dev (job, 10/2025 to 02/2026): Order screens.\n' +
        '- Agenda (personal project, since 03/2026)',
      falta: 'O perfil não tem a descrição em inglês de Agenda.',
    });
  });

  it('separa estudo de uso e informa o nível básico', () => {
    expect(responder('experiencia:Python').texto).toBe('Estudei Python em:\n- Curso X (curso): Introdução.');
    expect(responder('experiencia:Java').texto).toMatch(/^Meu nível em Java é básico\. Usei Java em:/);
  });
});

describe('por que esta vaga', () => {
  it('só fala em querer trabalhar com o que está marcado como foco', () => {
    expect(responder('motivo').texto).toBe(
      'Esta vaga envolve React, tecnologia com que quero trabalhar. Já usei essa tecnologia em: Loja (emprego) e Agenda (projeto pessoal).',
    );
    const python = { ...vaga, titulo: 'Dev', tags: [], descricao: 'Python' };
    expect(responder('motivo', 'en', juliane, python).texto).toBe(
      'This role involves Python. I have used it in: Curso X (course).',
    );
  });

  it('com várias tecnologias, não diz que todas foram usadas em cada lugar', () => {
    const perfil = { ...juliane, habilidades: juliane.habilidades.map((h) => ({ ...h, foco: true })) };
    const { texto } = responder('motivo', 'pt', perfil, { titulo: 'Dev', tags: [], descricao: 'React e Java' });
    expect(texto).toContain('Já usei uma ou mais delas em: Loja (emprego) e Agenda (projeto pessoal).');
  });

  it('fica em branco se a vaga não cita nada do perfil', () => {
    expect(responder('motivo', 'pt', juliane, { titulo: 'Dev PHP', tags: [], descricao: '' }).texto).toBe('');
  });
});

it('contato lista o que existe e avisa o resto', () => {
  expect(responder('links', 'en')).toEqual({
    texto: 'Email: juliane.demo@example.com\nGitHub: https://example.com/juliane-demo',
    falta: 'O perfil não tem: Telefone, Cidade, LinkedIn e Portfólio.',
  });
});

describe('lerIdioma', () => {
  it.each([
    ['Dev', 'Vaga para trabalhar com a equipe de produto', false, 'pt'],
    ['Desenvolvedor', 'You will work with the team', false, 'en'],
    // O resumo do velrino é sempre em inglês, então vale o título.
    ['Desenvolvedor(a) Backend', 'You will work with the team', true, 'pt'],
    ['Junior Backend Engineer', 'You will work with the team', true, 'en'],
    ['Full Cycle Developer Júnior', 'You will work with the team', true, 'pt'],
    // Espanhol tem "de" e "para", mas as respostas vão em inglês.
    ['Desarrollador', 'Buscamos una persona para el equipo de producto, con experiencia en React y los servicios del cliente.', false, 'en'],
  ])('%s', (titulo, descricao, resumida, esperado) => {
    expect(lerIdioma({ titulo, descricao, resumida })).toBe(esperado);
  });
});

describe('esquemaPerfil', () => {
  const erros = (mudanca: object) =>
    esquemaPerfil.safeParse({ ...dados, ...mudanca }).error?.issues.map((i) => i.path.join('.'));

  it('guarda campo vazio como null', () => {
    expect(esquemaPerfil.parse({ ...dados, email: ' ', github: '', pretensaoPt: '' })).toMatchObject({
      email: null,
      github: null,
      pretensaoPt: null,
    });
  });

  it.each([
    [{ github: 'javascript:alert(1)' }, 'github'],
    [{ email: 'ana' }, 'email'],
    [{ habilidades: [{ nome: 'React', grupo: 'principal' }, { nome: 'react', grupo: 'basica' }], experiencias: [] }, 'habilidades.1.nome'],
    [{ experiencias: [{ tipo: 'curso', nome: 'X', habilidades: ['Cobol'] }] }, 'experiencias.0.habilidades'],
    [{ experiencias: [{ tipo: 'curso', nome: 'X', inicio: '2026-05', fim: '2026-04' }] }, 'experiencias.0.fim'],
    [{ experiencias: [{ tipo: 'curso', nome: 'X', fim: '2026-04' }] }, 'experiencias.0.inicio'],
    [{ experiencias: [{ tipo: 'curso', nome: 'X', inicio: '05/2026' }] }, 'experiencias.0.inicio'],
  ])('recusa %o', (mudanca, campo) => expect(erros(mudanca)).toEqual([campo]));
});
