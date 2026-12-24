import type { EmpresaNaLista } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { novasParaAvisar, textoDoAviso, vagasEmDestaque } from './vagasParaAvisar';

const vaga = (id: number, criadaEm: string, destaque = true) => ({
  id,
  titulo: `Analista de TI ${id}`,
  nota: 40,
  vistaEm: criadaEm,
  criadaEm,
  destaque,
});
const empresa = (nome: string, meAvisar: boolean, vagas: ReturnType<typeof vaga>[]): EmpresaNaLista => ({
  cidade: 'Cidade Fictícia',
  empresa: nome,
  ondePublica: 'Gupy',
  candidaturas: 0,
  ultimaCandidatura: null,
  vagas,
  totalDeVagas: vagas.length,
  ultimaVagaVistaEm: null,
  meAvisar,
});

describe('avisos do navegador', () => {
  const empresas = [
    empresa('Papelaria Fictícia', true, [vaga(1, '2026-12-20T10:00:00.000Z'), vaga(2, '2026-12-22T10:00:00.000Z', false)]),
    empresa('Beta Exemplo', true, [vaga(3, '2026-12-23T10:00:00.000Z')]),
    empresa('Sem Aviso', false, [vaga(4, '2026-12-24T10:00:00.000Z')]),
  ];

  it('destaque só das empresas com Me avisar, da mais nova para a mais antiga', () => {
    expect(vagasEmDestaque(empresas).map((d) => [d.empresa, d.vaga.id])).toEqual([
      ['Beta Exemplo', 3],
      ['Papelaria Fictícia', 1],
    ]);
  });

  it('na primeira vez não avisa; depois, só o que ainda não foi avisado', () => {
    const destaques = vagasEmDestaque(empresas);
    const primeira = novasParaAvisar(destaques, null);
    expect(primeira).toEqual({ novas: [], guardar: '[3,1]' });
    expect(novasParaAvisar(destaques, '[1]').novas.map((d) => d.vaga.id)).toEqual([3]);
    expect(novasParaAvisar(destaques, primeira.guardar).novas).toEqual([]);
    expect(novasParaAvisar(destaques, 'estragado').novas).toEqual([]);
  });

  it('o texto fala da empresa quando é uma vaga, e conta quando são várias', () => {
    const destaques = vagasEmDestaque(empresas);
    expect(textoDoAviso(destaques.slice(0, 1))).toEqual({ titulo: 'Vaga nova na Beta Exemplo', corpo: 'Analista de TI 3' });
    expect(textoDoAviso(destaques)).toEqual({
      titulo: '2 vagas novas em empresas que você marcou',
      corpo: 'Beta Exemplo, Papelaria Fictícia',
    });
  });
});
