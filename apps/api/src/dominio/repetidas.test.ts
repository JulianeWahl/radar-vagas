import { describe, expect, it } from 'vitest';
import { acharLinkDeCandidatura } from './link';
import { normalizarTitulo, relacionarVagas, similaridade, type VagaParaComparar } from './repetidas';

function relacionar(...vagas: Partial<VagaParaComparar>[]) {
  const completas = vagas.map((vaga, i) => ({
    id: i + 1,
    titulo: `Vaga ${i}`,
    empresa: null,
    url: `https://fonte.com/${i}`,
    urlCandidatura: null,
    ...vaga,
  }));
  const relacoes = relacionarVagas(completas);
  return completas.map((v) => relacoes.get(v.id));
}

describe('relacionarVagas', () => {
  it('acha a mesma vaga por empresa e título, sem ligar para acento, caixa e "Ltda"', () => {
    const [, segunda] = relacionar(
      { empresa: 'Lógica Exemplo', titulo: 'Desenvolvedor(a) Júnior · React' },
      { empresa: 'LOGICA EXEMPLO LTDA', titulo: 'Desenvolvedor Junior / React' },
    );
    expect(segunda).toEqual({ repetidaDeId: 1, grupo: 'logica exemplo' });
  });

  it('acha por link de candidatura quando falta a empresa, e agrupa pela empresa da outra', () => {
    const link = 'https://vagas.exemplo.com/jobs/9';
    const [primeira, segunda] = relacionar(
      { urlCandidatura: `${link}?utm_source=github` },
      { empresa: 'Exemplo', urlCandidatura: link },
    );
    expect(primeira).toEqual({ repetidaDeId: null, grupo: 'exemplo' });
    expect(segunda).toEqual({ repetidaDeId: 1, grupo: 'exemplo' });
  });

  it('aponta todas para a que entrou primeiro', () => {
    const relacoes = relacionar(
      { urlCandidatura: 'https://x.com/jobs/1' },
      { urlCandidatura: 'https://x.com/jobs/1', empresa: 'X', titulo: 'Dev' },
      { empresa: 'X', titulo: 'Dev' },
    );
    expect(relacoes.map((r) => r?.repetidaDeId)).toEqual([null, 1, 1]);
  });

  it('não junta níveis diferentes, nem vagas sem empresa com o mesmo título', () => {
    const relacoes = relacionar(
      { empresa: 'X', titulo: 'Dev Júnior' },
      { empresa: 'X', titulo: 'Dev Pleno' },
      { titulo: 'Dev' },
      { titulo: 'Dev' },
    );
    expect(relacoes.every((r) => r?.repetidaDeId === null)).toBe(true);
    expect(relacoes[2]?.grupo).not.toBe(relacoes[3]?.grupo);
  });
});

describe('acharLinkDeCandidatura', () => {
  it.each([
    ['prefere o link que parece de vaga', 'https://exemplo.com/sobre e https://exemplo.com/vaga/1.', 'https://exemplo.com/vaga/1'],
    ['ignora página inicial', 'Site: https://exemplo.com', null],
    ['ignora WhatsApp', 'https://wa.me/550000000000', null],
    ['desiste quando há várias vagas', 'https://exemplo.com/jobs/1 https://exemplo.com/jobs/2', null],
    ['aceita o único link', 'Inscrição: https://forms.gle/abc', 'https://forms.gle/abc'],
    ['ignora quem indicou', 'https://exemplo.inhire.app/vagas/1/dev?r=2', 'https://exemplo.inhire.app/vagas/1/dev'],
    ['não quebra com link inválido', 'https://[', null],
  ])('%s', (_nome, texto, esperado) => expect(acharLinkDeCandidatura(texto)).toBe(esperado));
});

describe('similaridade', () => {
  const anuncio = [
    'Vaga: Desenvolvedora Front-end Júnior',
    'Remoto, CLT.',
    'Requisitos: React, TypeScript e testes.',
    'Benefícios: vale-refeição e plano de saúde.',
    'Candidate-se: https://vagas.exemplo.test/jobs/7?utm_source=grupo-a',
  ].join('\n');

  it('o mesmo anúncio, com outro rastreio no link e outra pontuação, passa de 90%', () => {
    const copia = anuncio.replace('grupo-a', 'grupo-b').replace('Vaga:', '📢 VAGA -').toUpperCase();
    expect(similaridade(anuncio, copia)).toBeGreaterThan(0.9);
  });

  it('o mesmo cargo com requisitos e benefícios diferentes fica abaixo de 90%', () => {
    const outra = [
      'Vaga: Desenvolvedora Front-end Júnior',
      'Híbrido em Recife, PJ.',
      'Requisitos: Vue, JavaScript e Figma.',
      'Benefícios: auxílio home office.',
      'Candidate-se: https://outra.exemplo.test/jobs/9',
    ].join('\n');
    expect(similaridade(anuncio, outra)).toBeLessThan(0.9);
  });

  it('textos vazios não são parecidos', () => {
    expect(similaridade('', '')).toBe(0);
  });

  it('normaliza o título', () => {
    expect(normalizarTitulo('Desenvolvedor(a) Front-End Jr.')).toBe(normalizarTitulo('desenvolvedor front end jr'));
  });
});
