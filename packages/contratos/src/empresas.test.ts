import { describe, expect, it } from 'vitest';
import { vagaDaEmpresa, vagaDeTecnologia, vagasAbertasDaEmpresa, VAGAS_POR_EMPRESA, type VagaAberta } from './empresas';

describe('vagaDaEmpresa', () => {
  it('aceita o nome com sufixo e os outros nomes, sem pegar outra empresa com o mesmo começo', () => {
    expect(vagaDaEmpresa('Papelaria Fictícia S/A', ['Papelaria Ficticia'])).toBe(true);
    expect(vagaDaEmpresa('Embalagens Exemplo Brasil', ['Embalagens Modelo', 'Embalagens Exemplo'])).toBe(true);
    expect(vagaDaEmpresa('Papelarias Fictícias', ['Papelaria Fictícia'])).toBe(false);
    expect(vagaDaEmpresa(null, ['Papelaria Fictícia'])).toBe(false);
    expect(vagaDaEmpresa('Qualquer', ['   '])).toBe(false);
  });
});

describe('vagaDeTecnologia', () => {
  it.each([
    'Analista de TI Júnior',
    'Técnico de Suporte de T.I.',
    'Desenvolvedor(a) Full Stack',
    'Analista de Sistemas ERP',
    'Assistente de Dados',
    'Estágio em Informática',
    'Analista de Suporte Técnico',
  ])('título de tecnologia: %s', (titulo) => {
    expect(vagaDeTecnologia(titulo)).toBe(true);
  });

  it.each(['Auxiliar de Produção', 'Operador de Máquina de Papel', 'Analista de Suporte a Vendas', 'Assistente Administrativo'])(
    'título de outra área: %s',
    (titulo) => {
      expect(vagaDeTecnologia(titulo, 'Atuar na linha de produção, com controle de qualidade e dados de produção.')).toBe(false);
    },
  );

  it('a descrição conta quando cita desenvolvimento ou TI de forma clara', () => {
    expect(vagaDeTecnologia('Analista Pleno', 'Vaga para a área de tecnologia da informação, com Python e SQL.')).toBe(true);
    expect(vagaDeTecnologia('Assistente', 'Apoio ao time, preenchendo planilhas.')).toBe(false);
  });
});

describe('vagasAbertasDaEmpresa', () => {
  const aberta = (id: number, empresa: string, titulo: string, vistaEm: string): VagaAberta => ({
    id,
    empresa,
    titulo,
    descricao: 'Descrição fictícia.',
    nota: 50,
    vistaEm,
    criadaEm: vistaEm,
  });
  const abertas = [
    aberta(3, 'Papelaria Fictícia S/A', 'Analista de TI', '2026-12-20T10:00:00.000Z'),
    aberta(2, 'Papel Antigo Ltda', 'Auxiliar de Produção', '2026-12-23T10:00:00.000Z'),
    aberta(1, 'Outra Empresa', 'Desenvolvedora React', '2026-12-24T10:00:00.000Z'),
  ];
  const empresa = { cidade: 'Cidade Fictícia', empresa: 'Papelaria Fictícia', ondePublica: 'Gupy', outrosNomes: ['Papel Antigo'] };

  it('junta pelos nomes, mantém a ordem e diz quando a última vaga foi vista', () => {
    expect(vagasAbertasDaEmpresa(empresa, abertas)).toEqual({
      vagas: [
        { id: 3, titulo: 'Analista de TI', nota: 50, vistaEm: '2026-12-20T10:00:00.000Z', criadaEm: '2026-12-20T10:00:00.000Z', destaque: false },
        { id: 2, titulo: 'Auxiliar de Produção', nota: 50, vistaEm: '2026-12-23T10:00:00.000Z', criadaEm: '2026-12-23T10:00:00.000Z', destaque: false },
      ],
      totalDeVagas: 2,
      ultimaVagaVistaEm: '2026-12-23T10:00:00.000Z',
    });
  });

  it('com soTecnologia, só as vagas de tecnologia; sem vaga, data nula; no máximo o limite', () => {
    expect(vagasAbertasDaEmpresa({ ...empresa, soTecnologia: true }, abertas).vagas.map((v) => v.id)).toEqual([3]);
    expect(vagasAbertasDaEmpresa({ ...empresa, empresa: 'Sem Vagas', outrosNomes: [] }, abertas)).toEqual({ vagas: [], totalDeVagas: 0, ultimaVagaVistaEm: null });
    const muitas = Array.from({ length: VAGAS_POR_EMPRESA + 3 }, (_, i) => aberta(i, 'Papelaria Fictícia', `Vaga ${i}`, '2026-12-20T10:00:00.000Z'));
    expect(vagasAbertasDaEmpresa(empresa, muitas).vagas).toHaveLength(VAGAS_POR_EMPRESA);
  });
});
