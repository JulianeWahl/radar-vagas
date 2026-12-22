import { describe, expect, it } from 'vitest';
import { emailDoAnuncio, montarEmail } from './email';

const resposta = (pergunta: string, titulo: string, texto: string) => ({ pergunta, titulo, texto, falta: null, editada: false });

describe('montarEmail', () => {
  it('usa o e-mail do anúncio, o cargo no assunto e a apresentação no texto', () => {
    const link = montarEmail({
      cargo: 'Dev Júnior',
      descricao: 'Envie o currículo para vagas@empresa-exemplo.test até sexta.',
      respostas: { idioma: 'pt', respostas: [resposta('pretensao', 'Pretensão', 'R$ 4.000'), resposta('apresentacao', 'Apresentação', 'Olá, sou a Juliane & gosto de React.')] },
    });
    const url = new URL(link);
    expect(url.protocol).toBe('mailto:');
    expect(url.pathname).toBe('vagas@empresa-exemplo.test');
    expect(url.searchParams.get('subject')).toBe('Candidatura: Dev Júnior');
    expect(url.searchParams.get('body')).toBe('Olá, sou a Juliane & gosto de React.');
  });

  it('em inglês, assunto em inglês; sem apresentação, junta as respostas preenchidas', () => {
    const url = new URL(
      montarEmail({
        cargo: 'Junior Dev',
        descricao: 'Apply on our site.',
        respostas: { idioma: 'en', respostas: [resposta('pretensao', 'Salary', '$1,000'), resposta('apresentacao', 'About me', '')] },
      }),
    );
    expect(url.pathname).toBe('');
    expect(url.searchParams.get('subject')).toBe('Application: Junior Dev');
    expect(url.searchParams.get('body')).toBe('Salary\n$1,000');
  });
});

describe('emailDoAnuncio', () => {
  it('pega o primeiro e-mail e ignora texto em volta', () => {
    expect(emailDoAnuncio('Contato: (rh@exemplo.test), ou ti@exemplo.test')).toBe('rh@exemplo.test');
    expect(emailDoAnuncio('Sem contato.')).toBeNull();
  });
});
