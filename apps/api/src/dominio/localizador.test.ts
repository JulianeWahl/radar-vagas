import { describe, expect, it } from 'vitest';
import { alertasDeGolpe, localizar, nomeDoDominio, type CandidaturaParaLocalizar } from './localizador';

// Empresas e pessoas fictícias.
const candidaturas: CandidaturaParaLocalizar[] = [
  {
    id: 1,
    empresa: 'Acme Tecnologia Ltda.',
    cargo: 'Desenvolvedor(a) Front-end Júnior',
    autorizadaEm: new Date(2026, 11, 9, 10),
    enviadaEm: new Date(2026, 11, 10, 15),
    links: ['https://acme.gupy.io/jobs/123?utm_source=linkedin'],
  },
  {
    id: 2,
    empresa: 'Acme Pagamentos',
    cargo: 'Desenvolvedor(a) Back-end Júnior',
    autorizadaEm: new Date(2026, 11, 1),
    enviadaEm: new Date(2026, 11, 2),
    links: ['https://jobs.acmepag.com.br/vaga/9'],
  },
  {
    id: 3,
    empresa: 'Beta Sistemas',
    cargo: 'Pessoa Desenvolvedora Full Stack',
    autorizadaEm: new Date(2026, 10, 20),
    enviadaEm: null,
    links: ['https://beta.com/carreiras/fullstack'],
  },
];

const ids = (texto: string) => localizar(texto, candidaturas).candidatas.map((c) => c.id);

describe('mensagem clara', () => {
  it('acha pela empresa, pelo cargo e pela data, e diz por quê', () => {
    const resultado = localizar(
      'Oi! Aqui é a Carla, recrutadora da Acme Tecnologia. Recebemos sua candidatura para Desenvolvedora Front-end, enviada em 10/12. Podemos conversar?',
      candidaturas,
    );
    expect(resultado.certeza).toBe('clara');
    expect(resultado.candidatas[0]).toEqual({
      id: 1,
      pontos: 50 + 25 + 15,
      motivos: [
        'Cita a empresa Acme Tecnologia Ltda.',
        'Cita o cargo Desenvolvedor(a) Front-end Júnior',
        'Cita 10/12, perto do dia em que você autorizou',
      ],
    });
  });

  it('acha pelo domínio do e-mail', () => {
    const resultado = localizar('De: talentos@acmepag.com.br\nOlá, tudo bem? Gostaríamos de marcar uma conversa.', candidaturas);
    expect(resultado).toMatchObject({ certeza: 'clara', candidatas: [{ id: 2, motivos: [expect.stringContaining('@acmepag.com.br')] }] });
  });

  // O link termina antes da vírgula da frase.
  it('acha pelo link da vaga, mesmo com rastreio diferente', () => {
    expect(localizar('Sobre a vaga https://acme.gupy.io/jobs/123?utm_source=email, você tem disponibilidade?', candidaturas).candidatas[0]?.id).toBe(1);
  });

  it('acha pelo link seguido de pontuação', () => {
    expect(localizar('Vi que você se candidatou em https://beta.com/carreiras/fullstack, certo?', candidaturas).candidatas[0]?.motivos).toContain('Cita o link da vaga');
  });

  it('acha pelo nome digitado, sem "Ltda." e com só a primeira palavra', () => {
    expect(ids('Beta')).toEqual([3]);
    expect(ids('beta sistemas ltda')).toEqual([3]);
    expect(localizar('Beta Sistemas', candidaturas).certeza).toBe('clara');
  });

  it('nome digitado igual a um e começo de outro: o igual vem primeiro, mas sem certeza', () => {
    const resultado = localizar('Acme', candidaturas);
    expect(resultado.candidatas.map((c) => [c.id, c.pontos])).toEqual([
      [1, 50],
      [2, 30],
    ]);
    expect(resultado.certeza).toBe('duvida');
    expect(ids('Acme Pagamentos')).toEqual([2]);
  });
});

describe('mensagem ambígua', () => {
  it('mostra as parecidas e não escolhe sozinho', () => {
    const resultado = localizar('Olá, sou da Acme e queria falar sobre a vaga de desenvolvedor.', candidaturas);
    expect(resultado.certeza).toBe('duvida');
    expect(resultado.candidatas.map((c) => c.id)).toEqual([1, 2]);
    expect(resultado.candidatas.every((c) => c.motivos.length > 0)).toBe(true);
  });

  it('o cargo sozinho não basta para ter certeza', () => {
    expect(localizar('Vimos seu perfil para a vaga de Full Stack.\nPodemos conversar?', candidaturas)).toMatchObject({
      certeza: 'duvida',
      candidatas: [{ id: 3 }],
    });
  });

  it('nada parecido', () => {
    expect(localizar('Olá! Temos uma oportunidade na Gama.', candidaturas)).toEqual({ candidatas: [], certeza: 'nenhuma', alertas: [] });
  });

  it('e-mail de provedor ou do sistema de recrutamento não identifica a empresa', () => {
    expect(nomeDoDominio('gmail.com')).toBeNull();
    expect(nomeDoDominio('gupy.io')).toBeNull();
    expect(nomeDoDominio('acme.gupy.io')).toBe('acme');
    expect(nomeDoDominio('mail.acme-pag.com.br')).toBe('acmepag');
    expect(ids('carla.rh@gmail.com')).toEqual([]);
  });
});

describe('golpe', () => {
  it.each([
    ['Para seguir no processo, pague a taxa de inscrição de R$ 89 pelo Pix.', 'Pede dinheiro'],
    ['You need to pay a training fee of 50 USD before starting.', 'Pede dinheiro'],
    ['Envie seus dados bancários (agência e conta) para o cadastro.', 'Pede dados bancários'],
    ['Please send your bank account details.', 'Pede dados bancários'],
    ['Mande uma foto do seu RG e uma selfie com o documento.', 'Pede foto de documento'],
    ["Please send a photo of your driver's license.", 'Pede foto de documento'],
    ['Interessados chamem no privado.', 'Pede contato no privado'],
    ['Manda mensagem no whatsapp que eu explico.', 'Pede contato no privado'],
    ['Para participar, envie seu CPF e data de nascimento.', 'Pede dados pessoais'],
    ['Mande fotos suas para o cadastro.', 'Pede fotos suas'],
    ['Faça um Pix de R$ 30 para reservar a vaga.', 'Pede dinheiro'],
  ])('%s', (texto, aviso) => {
    expect(alertasDeGolpe(texto)).toEqual([expect.stringContaining(aviso)]);
  });

  it('junta os alertas e continua procurando a candidatura', () => {
    const resultado = localizar('Acme Tecnologia aqui. Pague a taxa de cadastro e mande foto do CPF.', candidaturas);
    expect(resultado.alertas).toHaveLength(2);
    expect(resultado.candidatas[0]?.id).toBe(1);
  });

  it('não alerta em vaga de banco que pede experiência com Pix', () => {
    expect(alertasDeGolpe('Requisitos: experiência com Pix e Open Finance. Envie o currículo pelo site.')).toEqual([]);
  });

  it('não alerta em mensagem normal sobre salário e documentos', () => {
    expect(alertasDeGolpe('O salário é de R$ 4.000, pago todo dia 5. Na admissão, o RH explica a documentação.')).toEqual([]);
  });
});
