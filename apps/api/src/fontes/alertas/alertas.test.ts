import { describe, expect, it } from 'vitest';
import { emailFicticio, TEXTO_INDEED } from './exemplos';
import { lerAlertaIndeed } from './indeed';
import { BUSCA_DE_ALERTAS, fonteDoDominio, interpretarAlerta } from './index';

const RECEBIDO = new Date('2026-12-21T12:00:00Z');
const INDEED = 'Indeed <alerta@jobalert.indeed.com>';

describe('lerAlertaIndeed', () => {
  it('lê título, empresa, local, link, trecho e data de cada vaga', () => {
    const vagas = lerAlertaIndeed(TEXTO_INDEED, RECEBIDO);
    expect(vagas).toHaveLength(3);
    expect(vagas?.[0]).toEqual({
      titulo: 'Desenvolvedora Front-end Júnior',
      empresa: 'Loja Exemplo',
      local: 'Recife, PE',
      url: 'https://rastreio.exemplo.test/vaga/1',
      trecho: 'Conhecimento em React e Git.',
      publicadaEm: RECEBIDO,
    });
  });

  it('separa o local pelo último hífen e calcula a data pela idade', () => {
    const [, segunda, terceira] = lerAlertaIndeed(TEXTO_INDEED, RECEBIDO) ?? [];
    expect(segunda).toMatchObject({ empresa: 'Agência Modelo - Sul', local: 'Remoto', trecho: 'R$ 3.000 por mês\nCandidate-se facilmente\nNode.js e PostgreSQL no dia a dia.' });
    expect(segunda?.publicadaEm).toEqual(new Date('2026-12-18T12:00:00Z'));
    expect(terceira?.publicadaEm).toEqual(new Date('2026-11-21T12:00:00Z'));
  });

  it('ignora vaga com link que não é http ou https', () => {
    const texto = TEXTO_INDEED.replace('https://rastreio.exemplo.test/vaga/1', 'javascript:alert(1)');
    const vagas = lerAlertaIndeed(texto, RECEBIDO) ?? [];
    expect(vagas.map((vaga) => vaga.titulo)).not.toContain('Desenvolvedora Front-end Júnior');
    expect(vagas).toHaveLength(2);
  });

  it('devolve null quando nenhum bloco tem o formato de vaga', () => {
    expect(lerAlertaIndeed('Seu alerta foi criado.\r\n\r\nObrigado!', RECEBIDO)).toBeNull();
  });
});

describe('interpretarAlerta', () => {
  it('reconhece o Indeed pelo remetente e transforma as vagas', () => {
    const alerta = interpretarAlerta(emailFicticio({ de: INDEED, assunto: 'Vagas novas', texto: TEXTO_INDEED }));
    expect(alerta).toMatchObject({ fonte: 'indeed', remetente: 'jobalert.indeed.com', assunto: 'Vagas novas', recebidoEm: RECEBIDO });
    expect(alerta.vagas?.[0]).toMatchObject({
      titulo: 'Desenvolvedora Front-end Júnior',
      niveis: ['junior'],
      resumida: true,
      descricao: 'Conhecimento em React e Git.',
      urlCandidatura: null,
    });
    expect(alerta.vagas?.[1]?.modelo).toBe('remoto');
  });

  it('a mesma vaga em outro alerta tem o mesmo id, mesmo com outro link de rastreio', () => {
    const primeiro = interpretarAlerta(emailFicticio({ de: INDEED, assunto: 'a', texto: TEXTO_INDEED }));
    const outroLink = TEXTO_INDEED.replace('/vaga/1', '/vaga/1-outro-rastreio');
    const segundo = interpretarAlerta(emailFicticio({ de: INDEED, assunto: 'b', texto: outroLink }));
    expect(segundo.vagas?.[0]?.idExterno).toBe(primeiro.vagas?.[0]?.idExterno);
    expect(segundo.vagas?.[0]?.url).not.toBe(primeiro.vagas?.[0]?.url);
    expect(new Set(primeiro.vagas?.map((vaga) => vaga.idExterno)).size).toBe(3);
  });

  it('site conhecido sem leitor, ou formato desconhecido, volta sem vagas e sem inventar campos', () => {
    const linkedin = interpretarAlerta(emailFicticio({ de: 'Vagas <alertas@linkedin.com>', assunto: 'x', texto: TEXTO_INDEED }));
    expect(linkedin).toMatchObject({ fonte: 'linkedin', vagas: null });
    const mudou = interpretarAlerta(emailFicticio({ de: INDEED, assunto: 'x', texto: 'Um formato novo, sem blocos de vaga.' }));
    expect(mudou).toMatchObject({ fonte: 'indeed', vagas: null });
    const outro = interpretarAlerta(emailFicticio({ de: 'Loja <ofertas@loja.example>', assunto: 'x', texto: TEXTO_INDEED }));
    expect(outro).toMatchObject({ fonte: null, remetente: 'loja.example', vagas: null });
  });

  it('sem data válida no cabeçalho, usa o momento da leitura', () => {
    const agora = new Date('2026-12-22T08:00:00Z');
    expect(interpretarAlerta(emailFicticio({ de: INDEED, assunto: 'x', data: 'ontem', texto: TEXTO_INDEED }), agora).recebidoEm).toEqual(agora);
  });
});

describe('fontes dos alertas', () => {
  it('reconhece subdomínios e não confunde domínios parecidos', () => {
    expect(fonteDoDominio('jobalert.indeed.com')).toBe('indeed');
    expect(fonteDoDominio('indeed.com')).toBe('indeed');
    expect(fonteDoDominio('falsoindeed.com')).toBeNull();
    expect(fonteDoDominio('indeed.com.golpe.example')).toBeNull();
  });

  it('a busca no Gmail pede só os remetentes dos sites, do último mês', () => {
    expect(BUSCA_DE_ALERTAS).toBe('from:(indeed.com OR linkedin.com OR gupy.io OR programathor.com.br OR coodesh.com OR remotar.com.br) newer_than:30d');
  });
});
