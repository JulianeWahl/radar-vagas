import { esquemaPerfil } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarVaga, type VagaParaNota } from './nota';
import { PESOS } from './pesos';

const perfil = esquemaPerfil.parse({
  nome: 'Pessoa Fictícia',
  anosExperiencia: 1,
  cursoConcluido: true,
  cidadesProximas: [],
  habilidades: [
    { nome: 'React', sinonimos: [], grupo: 'principal', foco: true },
    { nome: 'TypeScript', sinonimos: [], grupo: 'principal', foco: true },
    { nome: 'Node.js', sinonimos: [], grupo: 'principal', foco: true },
    { nome: 'Java', sinonimos: [], grupo: 'basica', foco: false },
  ],
  idiomas: [{ nome: 'Inglês', nivel: 'intermediario' }],
});

function avaliar(vaga: Partial<VagaParaNota>) {
  const padrao = { titulo: 'Desenvolvedor Pleno', descricao: '', local: null, modelo: 'remoto' as const, niveis: ['pleno' as const], tags: [], resumida: false, idade: null, colada: false };
  return avaliarVaga({ ...padrao, ...vaga }, perfil);
}
const nivel = (vaga: Partial<VagaParaNota>) => avaliar(vaga).motivos[1];

describe('pleno possível com vagas fictícias', () => {
  it('entra: pede 1 a 2 anos e a stack central é do foco', () => {
    const avaliacao = avaliar({
      titulo: 'Desenvolvedora React Pleno',
      descricao: 'Requisitos:\n- 1 a 2 anos de experiência com React e TypeScript.\n- Git.',
    });
    expect(avaliacao.plenoPossivel).toBe(true);
    expect(avaliacao.motivos[1]).toEqual({ texto: 'Pleno possível: pede 1 a 2 anos e a stack bate (React)', pontos: PESOS.nivelPlenoPossivel });
  });

  it('entra: não diz quantos anos e o centro é Node', () => {
    expect(nivel({ titulo: 'Dev Back-end Pleno', descricao: 'Vamos construir APIs em Node.js com Node.js e PostgreSQL.' })).toEqual({
      texto: 'Pleno possível: não diz quantos anos pede e a stack bate (Node.js)',
      pontos: -5,
    });
  });

  it('entra pela frase "aceitamos júnior com experiência", mesmo com outra stack', () => {
    const avaliacao = avaliar({ titulo: 'Dev Java Pleno', descricao: 'Aceitamos júnior com experiência em Java e Spring.' });
    expect(avaliacao.plenoPossivel).toBe(true);
    expect(avaliacao.motivos[1]?.texto).toBe('Pleno possível: não diz quantos anos pede e diz "aceitamos júnior com experiência"');
  });

  it.each(['Vaga pleno júnior para o time de produto.', 'Buscamos pessoa júnior/pleno.'])('entra pela frase: %s', (descricao) => {
    expect(avaliar({ titulo: 'Desenvolvedor Pleno', descricao }).plenoPossivel).toBe(true);
  });

  it.each([
    ['pede 3 anos ou mais', 'Desenvolvedor React Pleno', 'Experiência de 3 anos com React.'],
    ['exige liderança', 'Desenvolvedor React Pleno', 'Você vai liderar o time de front-end com React.'],
    ['exige arquitetura', 'Desenvolvedor React Pleno', 'Definir a arquitetura das aplicações React.'],
    ['exige inglês fluente', 'Desenvolvedor React Pleno', 'Inglês fluente. React e TypeScript.'],
    ['stack fora do foco e sem frase', 'Desenvolvedor Java Pleno', 'Java, Spring e Kafka.'],
    ['título de líder', 'Tech Lead React Pleno', 'React.'],
  ])('não entra: %s, e fica com o desconto do pleno', (_caso, titulo, descricao) => {
    const avaliacao = avaliar({ titulo, descricao });
    expect(avaliacao.plenoPossivel).toBe(false);
  });

  it('não entra e mantém o desconto do pleno comum', () => {
    expect(nivel({ titulo: 'Desenvolvedor React Pleno', descricao: 'Pelo menos 4 anos de experiência com React.' })).toEqual({ texto: 'Pede nível pleno', pontos: PESOS.nivelPleno });
  });

  it('liderança só como diferencial não barra', () => {
    expect(avaliar({ titulo: 'Desenvolvedor React Pleno', descricao: 'Diferencial: experiência com liderança técnica.' }).plenoPossivel).toBe(true);
  });

  it('júnior não vira pleno possível, e a vaga descartada também não', () => {
    expect(avaliar({ titulo: 'Desenvolvedor React Júnior', niveis: ['junior'] }).plenoPossivel).toBe(false);
    expect(avaliar({ titulo: 'Vendedor Pleno', descricao: 'Vendas.' }).plenoPossivel).toBe(false);
  });
});
