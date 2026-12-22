import { describe, expect, it } from 'vitest';
import { decodificarCabecalho, lerEmail } from './mime';

const linhas = (...texto: string[]) => Buffer.from(texto.join('\r\n'), 'utf8');

describe('lerEmail', () => {
  it('lê cabeçalhos dobrados e um corpo simples', () => {
    const email = lerEmail(linhas('From: Alertas <alertas@exemplo.test>', 'Subject: Vagas', '  novas', '', 'Olá'));
    expect(email.cabecalhos.get('from')).toBe('Alertas <alertas@exemplo.test>');
    expect(email.cabecalhos.get('subject')).toBe('Vagas novas');
    expect(email.partes).toEqual([{ tipo: 'text/plain', texto: 'Olá' }]);
  });

  it('decodifica partes em base64 e quoted-printable dentro de multipart', () => {
    const html = Buffer.from('<p>Desenvolvedora Júnior</p>', 'utf8').toString('base64');
    const email = lerEmail(
      linhas(
        'Content-Type: multipart/alternative; boundary="fronteira"',
        '',
        'preâmbulo',
        '--fronteira',
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: quoted-printable',
        '',
        'Desenvolvedora J=C3=BAnior em Recife, com uma linha bem comprida que foi quebr=',
        'ada',
        '--fronteira',
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        html,
        '--fronteira--',
        '',
      ),
    );
    expect(email.partes.map((parte) => parte.tipo)).toEqual(['text/plain', 'text/html']);
    expect(email.partes[0]?.texto).toContain('Desenvolvedora Júnior em Recife, com uma linha bem comprida que foi quebrada');
    expect(email.partes[1]?.texto).toBe('<p>Desenvolvedora Júnior</p>');
  });

  it('entra em multipart dentro de multipart e em e-mail anexado', () => {
    const email = lerEmail(
      linhas(
        'Content-Type: multipart/mixed; boundary=externa',
        '',
        '--externa',
        'Content-Type: message/rfc822',
        '',
        'From: Site de vagas <alertas@vagas.test>',
        'Content-Type: multipart/alternative; boundary=interna',
        '',
        '--interna',
        'Content-Type: text/plain',
        '',
        'Vaga encaminhada',
        '--interna--',
        '--externa',
        'Content-Type: image/png',
        'Content-Transfer-Encoding: base64',
        '',
        'iVBORw0KGgo=',
        '--externa--',
      ),
    );
    expect(email.partes).toHaveLength(1);
    expect(email.partes[0]?.texto).toContain('Vaga encaminhada');
  });

  it('respeita o charset latin1', () => {
    const bruto = Buffer.concat([
      Buffer.from('Content-Type: text/plain; charset=iso-8859-1\r\n\r\n', 'latin1'),
      Buffer.from('Programação', 'latin1'),
    ]);
    expect(lerEmail(bruto).partes[0]?.texto).toBe('Programação');
  });
});

describe('decodificarCabecalho', () => {
  it('decodifica B e Q e junta pedaços seguidos', () => {
    expect(decodificarCabecalho('=?UTF-8?B?VmFnYXMgcGFyYSB2b2PDqg==?=')).toBe('Vagas para você');
    expect(decodificarCabecalho('=?utf-8?Q?Desenvolvedora_J=C3=BAnior?=')).toBe('Desenvolvedora Júnior');
    expect(decodificarCabecalho('=?UTF-8?Q?Ol=C3=A1?= =?UTF-8?Q?_Juliane?=')).toBe('Olá Juliane');
    expect(decodificarCabecalho('Sem codificação')).toBe('Sem codificação');
  });
});
