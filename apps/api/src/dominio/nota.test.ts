import type { Perfil } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { detectarNiveis } from './classificacao';
import { anosPedidos, lerVisto, pedeAvancado, separarFrases } from './leitura';
import { avaliarVaga, type VagaParaNota } from './nota';
import { PESOS } from './pesos';
import { detectarTecnologias } from './tecnologias';

const ana: Perfil = {
  nome: 'Ana Demo',
  anosExperiencia: 1,
  habilidades: [
    { nome: 'React', sinonimos: [], principal: true },
    { nome: 'Node.js', sinonimos: [], principal: true },
    { nome: 'Git', sinonimos: [], principal: false },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'intermediario' }],
};

function avaliar(vaga: Partial<VagaParaNota>, perfil = ana) {
  const padrao = { descricao: 'Vaga para trabalhar com a equipe.', local: null, modelo: null, niveis: [], tags: [] };
  return avaliarVaga({ titulo: 'Desenvolvedor', colada: false, ...padrao, ...vaga }, perfil);
}
const pontos = (vaga: Partial<VagaParaNota>, texto: string, perfil = ana) =>
  avaliar(vaga, perfil).motivos.find((m) => m.texto.includes(texto))?.pontos;

describe('nota', () => {
  it('é alta para júnior remoto com as tecnologias do perfil', () => {
    const { nota, motivos } = avaliar({
      titulo: 'Dev React Júnior',
      niveis: ['junior'],
      modelo: 'remoto',
      descricao: 'Vaga para trabalhar com React, Node.js e Git.',
    });
    expect(motivos).toEqual([
      { texto: 'Nível júnior', pontos: 30 },
      { texto: 'Pede React e Node.js, você tem', pontos: 16 },
      { texto: 'Cita Git, que você conhece', pontos: 2 },
      { texto: 'Remoto e aceita o Brasil', pontos: 10 },
    ]);
    expect(nota).toBe(88);
  });

  it('é sempre a soma dos motivos, entre 0 e 100', () => {
    const ruim = avaliar({ titulo: 'Dev Java', niveis: ['senior'], descricao: 'Pede 9 anos de experiência e inglês fluente.' });
    const soma = ruim.motivos.reduce((t, m) => t + m.pontos, PESOS.pontoDePartida);
    expect(soma).toBeLessThan(0);
    expect(ruim.nota).toBe(0);
  });
});

describe('descarte', () => {
  it.each(['Desenvolvedor Sênior', 'Sr. Software Engineer', 'Tech Lead', 'Staff Engineer', 'Software Engineering Manager', 'Arquiteto de Software'])(
    'descarta cargo alto: %s',
    (titulo) => {
      expect(avaliar({ titulo, niveis: detectarNiveis(titulo) })).toMatchObject({ nota: null, descarte: expect.stringContaining("cargo alto") as string });
    },
  );

  it.each(['Vendedor interno', 'Business Development Representative', 'Sales Engineer', 'Engenheiro Civil'])(
    'descarta outra área: %s',
    (titulo) => expect(avaliar({ titulo }).descarte).toBe('Fora de desenvolvimento'),
  );

  it('mantém o título que também aceita júnior', () => {
    expect(avaliar({ titulo: 'Dev Júnior/Pleno/Sênior', niveis: ['junior', 'pleno', 'senior'] }).descarte).toBeNull();
  });

  it('nunca descarta vaga colada pela usuária', () => {
    expect(avaliar({ titulo: 'Dev Sênior', niveis: ['senior'], colada: true }).nota).not.toBeNull();
  });
});

describe('nível', () => {
  it.each(['Software Engineer, Early Career', 'Entry-Level Developer', 'Graduate Developer', 'Dev Trainee'])(
    'trata como inicial: %s',
    (titulo) => expect(pontos({ titulo, niveis: detectarNiveis(titulo) }, 'Nível')).toBe(PESOS.nivelInicial),
  );
  it('vale o nível mais baixo', () => {
    expect(pontos({ niveis: ['pleno', 'senior'] }, 'pleno')).toBe(PESOS.nivelPleno);
  });
});

describe('visto', () => {
  const berlim = { local: 'Berlin', modelo: 'presencial' as const };
  it.each([
    ['Visa sponsorship is not available.', 'Não oferece visto', PESOS.vistoRecusado],
    ['We are unable to provide a work visa.', 'Não oferece visto', PESOS.vistoRecusado],
    ["We don’t sponsor visas.", 'Não oferece visto', PESOS.vistoRecusado],
    ['Não oferecemos visto de trabalho.', 'Não oferece visto', PESOS.vistoRecusado],
    ['We offer visa sponsorship.', 'Oferece visto', 0],
    ['Join our team in Berlin.', 'Visto não informado', PESOS.vistoNaoInformado],
  ])('%s', (descricao, texto, esperado) => {
    expect(pontos({ ...berlim, descricao }, texto)).toBe(esperado);
  });
  it('não aparece em vaga no Brasil', () => {
    expect(pontos({ local: 'Recife', modelo: 'presencial' }, 'isto')).toBeUndefined();
  });
  it('não confunde "visto que" com visto', () => {
    expect(lerVisto(separarFrases('Visto que o time cresceu, abrimos a vaga.'))).toBe('nao_informado');
  });
});

describe('remoto', () => {
  const en = (frase: string) => ({ modelo: 'remoto' as const, descricao: `You will work with the team and our product. ${frase}` });
  it.each([
    ['You must be based in the US.', 'restrito', PESOS.remotoRestrito],
    ['This role is US only.', 'restrito', PESOS.remotoRestrito],
    ['We do not accept candidates from Brazil.', 'restrito', PESOS.remotoRestrito],
    ['We hire across Latin America.', 'aceita o Brasil', PESOS.remotoAceitaBrasil],
    ['Come work with us.', 'confirme', 0],
    ['We help companies worldwide.', 'confirme', 0],
  ])('%s', (frase, texto, esperado) => {
    expect(pontos(en(frase), texto)).toBe(esperado);
  });
});

describe('experiência e idiomas', () => {
  it.each([
    ['Pelo menos 1 a 2 anos de experiência em Python.', 1],
    ['4+ years of Kotlin', 4],
    ['+5 anos de experiência Full-stack', 5],
    ['Com 31 anos de experiência no mercado.', null],
    ['Vesting de 4 anos.', null],
    ['Diferenciais\n- 3 anos de experiência com Go', null],
  ])('anos em "%s"', (texto, esperado) => {
    expect(anosPedidos(separarFrases(texto))).toBe(esperado);
  });

  it.each([
    ['Inglês C1+', 'sim'],
    ['Fluent spoken and written English.', 'sim'],
    ['Leitura de documentação técnica em inglês', 'nao'],
    ['Português fluente, inglês básico', 'nao'],
    ['Inglês avançado será um diferencial.', 'opcional'],
  ])('inglês avançado em "%s"', (texto, esperado) => {
    expect(pedeAvancado(separarFrases(texto), 'ingles')).toBe(esperado);
  });

  it('não desconta anos quando o perfil não informa a experiência', () => {
    const semAnos = { ...ana, anosExperiencia: null };
    expect(pontos({ descricao: 'Pede 5 anos de experiência.' }, 'não está no perfil', semAnos)).toBe(0);
  });
});

describe('tecnologias', () => {
  it.each([
    ['JavaScript', ['JavaScript']],
    ['React Native', ['React Native']],
    ['Back-end Engineer. Net (USD)', ['.NET']],
    ['Full-stack Engineer (Net+React)', ['React', '.NET']],
    ['C# e C++', ['C#', 'C++']],
    ['go to market, internet', []],
  ])('%s', (texto, esperado) => expect(detectarTecnologias(texto)).toEqual(esperado));

  it('ignora tecnologias citadas só no endereço de um link', () => {
    expect(pontos({ descricao: 'Candidate-se: https://exemplo.com/?origem=react' }, 'React')).toBeUndefined();
  });

  it('desconta quando o centro da vaga está fora do perfil', () => {
    expect(pontos({ titulo: 'Dev Java', descricao: 'Usamos Java e Git.' }, 'Centrada em Java')).toBe(-25);
    expect(pontos({ titulo: 'Dev React e Angular' }, 'Também pede Angular')).toBe(-6);
  });
});
