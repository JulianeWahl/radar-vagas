import { describe, expect, it } from 'vitest';
import { emailFicticio, TEXTO_GUPY, TEXTO_INDEED, TEXTO_LINKEDIN } from './exemplos';
import { lerAlertaGupy } from './gupy';
import { lerAlertaLinkedin } from './linkedin';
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
    expect(BUSCA_DE_ALERTAS).toBe(
      'from:(indeed.com OR jobalerts-noreply@linkedin.com OR jobs-noreply@linkedin.com OR gupy.io OR programathor.com.br OR coodesh.com OR remotar.com.br) newer_than:30d',
    );
  });
});

describe('lerAlertaLinkedin', () => {
  it('lê título, empresa, local e o link sem rastreio de cada vaga, e ignora "Ver todas as vagas"', () => {
    const vagas = lerAlertaLinkedin(TEXTO_LINKEDIN, RECEBIDO);
    expect(vagas).toHaveLength(3);
    expect(vagas?.[0]).toEqual({
      titulo: 'Desenvolvedora Front-end Júnior',
      empresa: 'Loja Exemplo',
      local: 'Recife, Pernambuco, Brasil (Remoto)',
      url: 'https://www.linkedin.com/jobs/view/4000000001',
      trecho: 'Desenvolvedora Front-end Júnior na Loja Exemplo, Recife, Pernambuco, Brasil (Remoto).\nCandidatura simplificada',
      publicadaEm: RECEBIDO,
    });
  });

  it('selos, conexões e salário vão para o trecho, sem virar empresa ou local', () => {
    const [, segunda] = lerAlertaLinkedin(TEXTO_LINKEDIN, RECEBIDO) ?? [];
    expect(segunda).toMatchObject({ titulo: 'Pessoa Desenvolvedora Node.js Jr', empresa: 'Agência Modelo', local: 'São Paulo, São Paulo, Brasil (Híbrido)' });
    expect(segunda?.trecho).toContain('R$ 4.000/mês');
  });

  it('em inglês, com "View job" e o link na linha seguinte', () => {
    const texto = ['Your job alert for junior developer', '', 'Junior React Developer', 'Example Corp', 'Brazil (Remote)', 'View job:', 'https://www.linkedin.com/jobs/view/4000000009/?refId=1'].join('\n');
    expect(lerAlertaLinkedin(texto, RECEBIDO)).toEqual([expect.objectContaining({ titulo: 'Junior React Developer', empresa: 'Example Corp', local: 'Brazil (Remote)' })]);
  });

  it('lê o formato real de dezembro de 2026: "Visualizar vaga:" e os selos novos, com dados fictícios', () => {
    const texto = [
      'Seu alerta de vaga para desenvolvedor júnior em: Recife foi criado',
      'Novas vagas correspondem às suas preferências.',
      'Gerenciar alertas: https://www.linkedin.com/comm/jobs/alerts?trk=x',
      '',
      'Desenvolvedora Front-end Júnior',
      'Loja Exemplo',
      'Recife, PE',
      '',
      'Esta empresa está contratando',
      'Visualizar vaga: https://www.linkedin.com/comm/jobs/view/4000000011/?trackingId=a',
      '',
      '---------------------------------------------------------',
      '',
      'Desenvolvedor Node.js Jr',
      'Agência Modelo',
      'Brasil',
      'Candidate-se com currículo e perfil',
      'Visualizar vaga: https://www.linkedin.com/comm/jobs/view/4000000012/?trackingId=b',
      '',
      '---------------------------------------------------------',
      '',
      'Ver todas as vagas no LinkedIn: https://www.linkedin.com/comm/jobs/search?keywords=dev',
      '',
      'Novas vagas dos seus outros alertas',
      'Vagas de <strong class="font-bold">Engenheiro</strong>',
      'Software Engineer | Remoto',
      'Empresa Fictícia',
      'São Paulo, SP',
      '',
      '1 conexão',
      'Visualizar vaga: https://www.linkedin.com/comm/jobs/view/4000000013/?trackingId=c',
    ].join('\n');
    expect(lerAlertaLinkedin(texto, RECEBIDO)?.map((v) => [v.titulo, v.empresa, v.local, v.url])).toEqual([
      ['Desenvolvedora Front-end Júnior', 'Loja Exemplo', 'Recife, PE', 'https://www.linkedin.com/jobs/view/4000000011'],
      ['Desenvolvedor Node.js Jr', 'Agência Modelo', 'Brasil', 'https://www.linkedin.com/jobs/view/4000000012'],
      ['Software Engineer | Remoto', 'Empresa Fictícia', 'São Paulo, SP', 'https://www.linkedin.com/jobs/view/4000000013'],
    ]);
    expect(lerAlertaLinkedin(texto, RECEBIDO)?.[0]?.trecho).toBe('Desenvolvedora Front-end Júnior na Loja Exemplo, Recife, PE.\nEsta empresa está contratando');
  });

  it('devolve null para e-mail do LinkedIn que não é alerta de vaga', () => {
    expect(lerAlertaLinkedin('Você tem 3 novas mensagens.\nVer mensagens: https://www.linkedin.com/messaging/', RECEBIDO)).toBeNull();
  });

  it('pelo remetente, vira vaga com nível e modelo', () => {
    const alerta = interpretarAlerta(emailFicticio({ de: 'LinkedIn <jobalerts-noreply@linkedin.com>', assunto: 'Desenvolvedor júnior: 3 vagas novas', texto: TEXTO_LINKEDIN }));
    expect(alerta).toMatchObject({ fonte: 'linkedin', remetente: 'linkedin.com' });
    expect(alerta.vagas?.[0]).toMatchObject({ titulo: 'Desenvolvedora Front-end Júnior', niveis: ['junior'], modelo: 'remoto', resumida: true });
    expect(alerta.vagas?.[1]?.modelo).toBe('hibrido');
  });
});

describe('lerAlertaGupy, com e-mail fictício', () => {
  it('lê título, empresa, local e link sem rastreio de cada vaga, sem repetir a do botão', () => {
    expect(lerAlertaGupy(TEXTO_GUPY, RECEBIDO)).toEqual([
      {
        titulo: 'Desenvolvedora Front-end Júnior',
        empresa: 'Empresa Exemplo',
        local: 'Recife - PE',
        url: 'https://empresaexemplo.gupy.io/jobs/9000001',
        trecho: 'Desenvolvedora Front-end Júnior na Empresa Exemplo, Recife - PE.\nRemoto\nEfetivo',
        publicadaEm: RECEBIDO,
      },
      expect.objectContaining({ titulo: 'Pessoa Desenvolvedora Node.js Jr', empresa: 'Agência Modelo', local: 'São Paulo - SP', url: 'https://agenciamodelo.gupy.io/jobs/9000002' }),
    ]);
  });

  it('formato desconhecido ou e-mail sem vaga volta null (não reconhecido)', () => {
    expect(lerAlertaGupy('Sua candidatura foi recebida! Acompanhe em https://portal.gupy.io/candidates/applications', RECEBIDO)).toBeNull();
    expect(lerAlertaGupy('Um formato novo, com o link https://empresa.gupy.io/jobs/1 sozinho.', RECEBIDO)).toBeNull();
  });

  it('pelo remetente da Gupy, vira vaga com nível e modelo; formato estranho fica sem vagas', () => {
    const alerta = interpretarAlerta(emailFicticio({ de: 'Gupy <alertas@gupy.io>', assunto: 'Novas vagas para você', texto: TEXTO_GUPY }));
    expect(alerta).toMatchObject({ fonte: 'gupy', remetente: 'gupy.io' });
    expect(alerta.vagas?.[0]).toMatchObject({ titulo: 'Desenvolvedora Front-end Júnior', niveis: ['junior'], modelo: 'remoto', resumida: true });
    expect(alerta.vagas?.[1]?.modelo).toBe('hibrido');
    const estranho = interpretarAlerta(emailFicticio({ de: 'Gupy <alertas@gupy.io>', assunto: 'x', texto: 'Novidades da Gupy para você.' }));
    expect(estranho).toMatchObject({ fonte: 'gupy', vagas: null });
  });
});
