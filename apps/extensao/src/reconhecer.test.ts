import type { Preenchimento } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import {
  normalizar,
  perguntaDoCampo,
  reconhecerCampo,
  respostasPorPergunta,
  valoresDoPreenchimento,
  type Descritor,
} from './reconhecer';

const campo = (parcial: Partial<Descritor>): Descritor => ({
  tipo: 'text',
  rotulo: '',
  ariaLabel: '',
  placeholder: '',
  name: '',
  id: '',
  autocomplete: '',
  ...parcial,
});

describe('normalizar', () => {
  it('tira acento, símbolo e maiúscula', () => {
    expect(normalizar('  Pretensão Salarial (R$) * ')).toBe('pretensao salarial r');
    expect(normalizar('E-mail')).toBe('e mail');
  });
});

describe('reconhecerCampo', () => {
  it.each([
    // Greenhouse
    [{ rotulo: 'First Name *', name: 'job_application[first_name]' }, 'primeiroNome'],
    [{ rotulo: 'Last Name *', name: 'job_application[last_name]' }, 'sobrenome'],
    [{ rotulo: 'Email *', tipo: 'email' }, 'email'],
    [{ rotulo: 'Phone' }, 'telefone'],
    [{ rotulo: 'LinkedIn Profile' }, 'linkedin'],
    [{ rotulo: 'Website' }, 'portfolio'],
    [{ rotulo: 'Why do you want to work at Example Co?', tipo: 'textarea' }, 'motivo'],
    [{ rotulo: 'Cover Letter', tipo: 'textarea' }, 'apresentacao'],
    // Lever
    [{ rotulo: 'Full name ✱', name: 'name' }, 'nome'],
    [{ rotulo: 'Current location', name: 'location' }, 'cidade'],
    [{ rotulo: 'LinkedIn URL', name: 'urls[LinkedIn]' }, 'linkedin'],
    [{ rotulo: 'GitHub URL', name: 'urls[GitHub]' }, 'github'],
    [{ rotulo: 'Portfolio URL', name: 'urls[Portfolio]' }, 'portfolio'],
    [{ rotulo: 'What is your salary expectation?' }, 'pretensao'],
    // Português
    [{ rotulo: 'Nome completo' }, 'nome'],
    [{ rotulo: 'E-mail' }, 'email'],
    [{ rotulo: 'Telefone / WhatsApp' }, 'telefone'],
    [{ rotulo: 'Cidade onde mora' }, 'cidade'],
    [{ rotulo: 'Portfólio' }, 'portfolio'],
    [{ rotulo: 'Pretensão salarial' }, 'pretensao'],
    [{ rotulo: 'Quando você pode começar?' }, 'disponibilidade'],
    [{ rotulo: 'Fale um pouco sobre você', tipo: 'textarea' }, 'apresentacao'],
    [{ rotulo: 'Por que você quer trabalhar aqui?', tipo: 'textarea' }, 'motivo'],
    [{ rotulo: 'Nível de inglês' }, 'ingles'],
    // Sem rótulo: placeholder, nome técnico, autocomplete e tipo
    [{ placeholder: 'Seu nome' }, 'nome'],
    [{ name: 'firstName' }, 'primeiroNome'],
    [{ autocomplete: 'section-a tel-national' }, 'telefone'],
    [{ tipo: 'email', name: 'campo3' }, 'email'],
    [{ tipo: 'file', rotulo: 'Resume/CV' }, 'curriculo'],
    [{ tipo: 'file', name: 'resume' }, 'curriculo'],
    [{ tipo: 'file', rotulo: 'Anexe seu currículo' }, 'curriculo'],
  ] as const)('%o é %s', (parcial, esperado) => {
    expect(reconhecerCampo(campo(parcial))).toBe(esperado);
  });

  it.each([
    { tipo: 'password', rotulo: 'Qualquer coisa' },
    { rotulo: 'Senha' },
    { rotulo: 'Confirme a senha' },
    { name: 'g-recaptcha-response', tipo: 'textarea' },
    { rotulo: 'Usuário' },
    { rotulo: 'Username' },
    { autocomplete: 'one-time-code' },
    { rotulo: 'Código de verificação' },
    { name: 'login_email', tipo: 'email' },
  ])('não toca em %o', (parcial) => {
    expect(reconhecerCampo(campo(parcial))).toBe('proibido');
  });

  it.each([
    { rotulo: 'Salário atual' },
    { rotulo: 'Current salary' },
    { rotulo: 'Nome da empresa atual' },
    { rotulo: 'Company name' },
    { rotulo: 'Nome social' },
    { rotulo: 'How did you hear about us?' },
    { rotulo: 'CPF' },
    { tipo: 'file', rotulo: 'Cover letter' },
    { tipo: 'file', rotulo: 'Foto' },
  ])('deixa para você: %o', (parcial) => {
    expect(reconhecerCampo(campo(parcial))).toBeNull();
  });

  it('o rótulo vale mais que o nome técnico', () => {
    expect(reconhecerCampo(campo({ rotulo: 'GitHub', name: 'website' }))).toBe('github');
  });
});

describe('valoresDoPreenchimento', () => {
  const base: Preenchimento = {
    candidaturaId: 1,
    vagaId: 1,
    cargo: 'Dev Front-end Júnior',
    empresa: 'Loja Exemplo',
    idioma: 'pt',
    curriculo: { id: 1, nome: 'curriculo-juliane-demo.pdf', formato: 'pdf' },
    contato: {
      nome: 'Juliane  Demo Exemplo',
      email: 'juliane.demo@example.com',
      telefone: null,
      cidade: '  ',
      linkedin: 'https://example.com/in/juliane-demo',
      github: null,
      portfolio: null,
    },
    respostas: [
      { pergunta: 'apresentacao', titulo: 'Apresentação', texto: 'Sou dev front-end.' },
      { pergunta: 'experiencia:React', titulo: 'Experiência com React', texto: 'Fiz dois projetos.' },
    ],
    respostasSalvas: [],
  };

  it('separa o nome e deixa de fora o que está vazio', () => {
    const valores = valoresDoPreenchimento(base);
    expect(valores.get('primeiroNome')).toBe('Juliane');
    expect(valores.get('sobrenome')).toBe('Demo Exemplo');
    expect(valores.has('telefone')).toBe(false);
    expect(valores.has('cidade')).toBe(false);
    expect(valores.get('apresentacao')).toBe('Sou dev front-end.');
  });

  it('não usa as respostas de experiência, que não têm campo próprio', () => {
    expect([...valoresDoPreenchimento(base).values()]).not.toContain('Fiz dois projetos.');
  });

  it('nome de uma palavra só fica sem sobrenome', () => {
    const valores = valoresDoPreenchimento({ ...base, contato: { ...base.contato, nome: 'Juliane' } });
    expect(valores.has('sobrenome')).toBe(false);
  });
});

describe('respostas salvas', () => {
  it('acha a mesma pergunta sem acento, maiúscula ou asterisco', () => {
    const salvas = respostasPorPergunta([{ pergunta: 'Você tem CNH?', texto: 'Sim, categoria B.' }]);
    expect(salvas.get(normalizar('voce tem cnh *'))).toBe('Sim, categoria B.');
  });

  it('a pergunta vem do que a pessoa vê, nunca do nome técnico', () => {
    expect(perguntaDoCampo(campo({ rotulo: 'Pode viajar?', name: 'q1' }))).toBe('Pode viajar?');
    expect(perguntaDoCampo(campo({ placeholder: 'Sua cidade' }))).toBe('Sua cidade');
    expect(perguntaDoCampo(campo({ name: 'cards[a1][field0]' }))).toBe('');
  });
});
