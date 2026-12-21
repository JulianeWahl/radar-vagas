import { describe, expect, it } from 'vitest';
import { detectarModelo, detectarNiveis } from './classificacao';
import { normalizarLink } from './link';
import { htmlParaTexto, limparTexto } from './texto';

describe('htmlParaTexto', () => {
  it('mantém parágrafos, listas e o endereço dos links', () => {
    const html = '<h2>Vaga</h2><p>Oi &amp; tchau</p><ul><li>React</li><li>Node</li></ul><a href="https://a.com/x">Candidate-se</a>';
    const texto = htmlParaTexto(html);
    expect(texto).toMatch(/^Vaga\n\nOi & tchau\n\n/);
    expect(texto).toContain('- React\n');
    expect(texto).toContain('Candidate-se (https://a.com/x)');
  });

  it('descarta script, estilo e imagem', () => {
    const texto = htmlParaTexto('<script>alert(1)</script><style>p{}</style><img src=x onerror=alert(1)><p>Vaga</p>');
    expect(texto).toBe('Vaga');
  });
});

it('limparTexto remove caracteres de controle e linhas vazias demais', () => {
  expect(limparTexto('a\u0000 \r\n\r\n\r\n\r\nb\u00A0c ')).toBe('a\n\nb c');
});

describe('classificação', () => {
  it.each([
    ['Dev java junior', ['junior']],
    ['AI Engineer Jr.', ['junior']],
    ['Estágio em IA Estagiário', ['estagio']],
    ['Developer Junior/Pleno', ['junior', 'pleno']],
    ['International Sales', []],
  ])('níveis de "%s"', (texto, esperado) => {
    expect(detectarNiveis(texto)).toEqual(esperado);
  });

  it('usa as labels só quando o título não decide', () => {
    expect(detectarModelo('[Remoto] Dev', 'Remoto Híbrido')).toBe('remoto');
    expect(detectarModelo('Dev', 'CLT Alocado')).toBe('presencial');
    expect(detectarModelo('Dev', 'Remoto Híbrido')).toBeNull();
  });
});

describe('normalizarLink', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/123/?refId=a&trackingId=b', 'https://www.linkedin.com/jobs/view/123'],
    ['https://br.linkedin.com/jobs/view/dev-junior-na-x-123', 'https://www.linkedin.com/jobs/view/123'],
    ['https://www.linkedin.com/jobs/collections/?currentJobId=123', 'https://www.linkedin.com/jobs/view/123'],
    ['https://x.gupy.io/jobs/9?jobBoardSource=gupy_portal', 'https://x.gupy.io/jobs/9'],
    ['https://a.com/vaga/?b=2&utm_source=x&a=1#topo', 'https://a.com/vaga?a=1&b=2'],
    ['https://linkedin.com.golpe.example/jobs/view/123', 'https://linkedin.com.golpe.example/jobs/view/123'],
  ])('%s', (link, esperado) => {
    expect(normalizarLink(link)).toBe(esperado);
  });
});
