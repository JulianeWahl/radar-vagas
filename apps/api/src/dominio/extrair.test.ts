import { describe, expect, it } from 'vitest';
import { extrairVagas, limparLinha, pareceVaga } from './extrair';

// Mensagens fictícias, no formato comum em grupos de vagas.
const UMA = `🚀 VAGA: Desenvolvedora Front-end Júnior
🏢 Empresa: Loja Fictícia
📍 Local: Remoto
💰 Salário: R$ 4.000 (CLT)

Requisitos:
• React e TypeScript
• Git

👉 Candidate-se: https://vagas.exemplo.test/loja-ficticia/frontend-jr?utm_source=telegram`;

describe('pareceVaga', () => {
  it('aceita anúncio com cargo e sinais de vaga', () => {
    expect(pareceVaga(UMA)).toBe(true);
    expect(pareceVaga('Estamos contratando dev Python pleno, remoto, PJ. Manda o CV.')).toBe(true);
  });

  it.each([
    'Bom dia, pessoal!',
    'Alguém sabe se a vaga de desenvolvedor da Loja Fictícia ainda está aberta?',
    'Procuro vaga de desenvolvedor júnior, remoto. #opentowork',
    'Curso de React com 50% de desconto, inscrições abertas',
    'Desenvolvedor aqui, alguém indica um bom teclado?',
  ])('recusa conversa: %s', (texto) => {
    expect(pareceVaga(texto)).toBe(false);
  });
});

describe('extrairVagas', () => {
  it('lê título, empresa, local, nível e link de uma mensagem com rótulos', () => {
    expect(extrairVagas(UMA)).toEqual([
      {
        titulo: 'Desenvolvedora Front-end Júnior',
        empresa: 'Loja Fictícia',
        local: 'Remoto',
        modelo: 'remoto',
        niveis: ['junior'],
        link: 'https://vagas.exemplo.test/loja-ficticia/frontend-jr',
        descricao: expect.stringContaining('React e TypeScript') as string,
      },
    ]);
  });

  it('lê cargo, empresa e lugar numa linha só, separados por barra', () => {
    const [vaga] = extrairVagas('#vaga Dev Backend Jr | Agenda Demo | São Paulo/SP\nHíbrido, CLT, requisitos: Node.js\nhttps://agenda.exemplo.test/jobs/42');
    expect(vaga).toMatchObject({ titulo: 'Dev Backend Jr', empresa: 'Agenda Demo', local: 'São Paulo/SP', modelo: 'hibrido', niveis: ['junior'] });
  });

  it('lê a empresa depois de "na" no título', () => {
    const [vaga] = extrairVagas('Estamos contratando: Analista de Dados Pleno na Exemplo Co\nRemoto, PJ.\nRequisitos: SQL');
    expect(vaga).toMatchObject({ titulo: 'Analista de Dados Pleno', empresa: 'Exemplo Co', niveis: ['pleno'], local: 'Remoto' });
  });

  it('acha a cidade com estado no meio do texto', () => {
    const [vaga] = extrairVagas('Vaga: Analista de Dados Pleno\nHíbrido em Recife/PE, PJ. Requisitos: SQL.');
    expect(vaga?.local).toBe('Recife/PE');
    expect(extrairVagas('Vaga: Dev Java Júnior\nPresencial em São Paulo - SP, CLT.')[0]?.local).toBe('São Paulo/SP');
  });

  it('separa várias vagas por linha de traços', () => {
    const texto = `${UMA}\n\n------\n\nVaga: Engenheiro de QA Sênior\nEmpresa: Exemplo Co\nModelo: Híbrido\nRequisitos: Cypress\nhttps://exemplo.test/careers/qa`;
    const vagas = extrairVagas(texto);
    expect(vagas.map((v) => [v.titulo, v.empresa])).toEqual([
      ['Desenvolvedora Front-end Júnior', 'Loja Fictícia'],
      ['Engenheiro de QA Sênior', 'Exemplo Co'],
    ]);
    expect(vagas[1]?.descricao).not.toContain('Loja Fictícia');
  });

  it('separa vagas em parágrafos que começam com o cargo', () => {
    const texto = [
      'Desenvolvedor Python Júnior - Exemplo Co - Remoto',
      'CLT, requisitos: Django. Candidate-se: https://exemplo.test/jobs/1',
      '',
      'Designer UX Pleno - Loja Fictícia - Recife/PE',
      'Presencial, PJ, experiência com Figma. https://loja.exemplo.test/vagas/ux',
    ].join('\n');
    expect(extrairVagas(texto).map((v) => [v.titulo, v.empresa, v.local, v.link])).toEqual([
      ['Desenvolvedor Python Júnior', 'Exemplo Co', 'Remoto', 'https://exemplo.test/jobs/1'],
      ['Designer UX Pleno', 'Loja Fictícia', 'Recife/PE', 'https://loja.exemplo.test/vagas/ux'],
    ]);
  });

  it('não corta a vaga quando a descrição cita outro cargo', () => {
    const texto = 'Vaga: Desenvolvedora Mobile Júnior\nRemoto, CLT.\n\nVocê vai trabalhar com o Tech Lead e com o time de QA.\nRequisitos: Flutter';
    expect(extrairVagas(texto)).toHaveLength(1);
  });

  it('ignora o link de contato e fica sem link quando só há WhatsApp', () => {
    const [vaga] = extrairVagas('Vaga de Desenvolvedor PHP Júnior, remoto, CLT. Interessados chamem https://wa.me/5500000000000');
    expect(vaga?.link).toBeNull();
  });

  it('não devolve nada para texto que não é vaga', () => {
    expect(extrairVagas('Bom dia, grupo! Alguém vai no evento de sábado?')).toEqual([]);
  });

  it('com insistir, um texto curto com cargo vira uma vaga', () => {
    expect(extrairVagas('Dev React Jr')).toEqual([]);
    expect(extrairVagas('Dev React Jr', { insistir: true })).toMatchObject([{ titulo: 'Dev React Jr', niveis: ['junior'] }]);
    expect(extrairVagas('Bom dia!', { insistir: true })).toEqual([]);
  });
});

describe('limparLinha', () => {
  it('tira emoji, marcação e marcador de lista', () => {
    expect(limparLinha('👉 **Vaga:**  _Dev_  Jr ✅')).toBe('Vaga: Dev Jr');
    expect(limparLinha('• React')).toBe('React');
  });
});
