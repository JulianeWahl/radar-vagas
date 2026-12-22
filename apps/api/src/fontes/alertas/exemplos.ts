// Alertas fictícios com a estrutura dos reais. Nenhum nome, empresa ou link verdadeiro.

export const TEXTO_INDEED = [
  'Seu Alerta de Vagas está ativo.',
  '',
  'Você receberá seu primeiro Alerta de Vagas diário para vagas de desenvolvedora junior.',
  '',
  'https://rastreio.exemplo.test/procurar',
  '',
  '3 vagas abertas de desenvolvedora junior',
  '',
  'Desenvolvedora Front-end Júnior',
  'Loja Exemplo - Recife, PE',
  'Conhecimento em React e Git.',
  'Recém publicada',
  'https://rastreio.exemplo.test/vaga/1',
  '',
  'Pessoa Desenvolvedora Back-end Jr',
  'Agência Modelo - Sul - Remoto',
  'R$ 3.000 por mês',
  'Candidate-se facilmente',
  'Node.js e PostgreSQL no dia a dia.',
  'há 3 dias',
  'https://rastreio.exemplo.test/vaga/2',
  '',
  'Desenvolvedor Full Stack Júnior',
  'Empresa Fictícia Ltda. - Curitiba, PR',
  'TypeScript no front e no back…',
  'há 30+ dias',
  'https://rastreio.exemplo.test/vaga/3',
  '',
  'Ver todas as vagas',
  '',
  'https://rastreio.exemplo.test/todas',
].join('\r\n');

function quotedPrintable(texto: string): string {
  return [...Buffer.from(texto, 'utf8')]
    .map((byte) => (byte > 126 || byte === 61 ? `=${byte.toString(16).toUpperCase().padStart(2, '0')}` : String.fromCharCode(byte)))
    .join('');
}

export function emailFicticio(opcoes: { de: string; assunto: string; data?: string; texto: string }): Buffer {
  return Buffer.from(
    [
      'Delivered-To: ana.alertas@example.com',
      'X-Forwarded-For: ana@example.com ana.alertas@example.com',
      `Date: ${opcoes.data ?? 'Mon, 21 Dec 2026 12:00:00 +0000'}`,
      `From: ${opcoes.de}`,
      `Subject: ${opcoes.assunto}`,
      'Content-Type: multipart/alternative; boundary="fronteira"',
      '',
      '--fronteira',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      quotedPrintable(opcoes.texto),
      '--fronteira',
      'Content-Type: text/html; charset=UTF-8',
      '',
      '<p>versão em HTML</p>',
      '--fronteira--',
      '',
    ].join('\r\n'),
    'utf8',
  );
}
