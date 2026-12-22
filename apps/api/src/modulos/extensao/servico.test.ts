import { esquemaPerfil, type CopiaVaga } from '@radar/contratos';
import { describe, expect, it } from 'vitest';
import { ErroApi } from '../../infra/erros';
import type { CandidaturaFaltaEnviar } from './repositorio';
import { criarServicoExtensao } from './servico';

const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  email: 'juliane.demo@example.com',
  telefone: '(11) 90000-0000',
  cidade: 'Cidade Exemplo',
  linkedin: 'https://example.com/in/juliane-demo',
  github: null,
  portfolio: null,
  anosExperiencia: 0,
  habilidades: [],
  idiomas: [],
});

function candidatura(id: number, url: string, urlCandidatura: string | null = null): CandidaturaFaltaEnviar {
  const vaga: CopiaVaga = {
    fonte: 'manual',
    url,
    urlCandidatura,
    titulo: `Vaga ${id}`,
    empresa: 'Loja Exemplo',
    local: null,
    modelo: null,
    pais: null,
    salario: null,
    descricao: '',
    publicadaEm: null,
    nota: null,
    motivos: [],
  };
  return {
    id,
    vagaId: id + 100,
    cargo: `Vaga ${id}`,
    empresa: 'Loja Exemplo',
    autorizadaEm: new Date('2026-12-20T12:00:00Z'),
    curriculo: { id: 7, nome: 'curriculo-juliane-demo.pdf', formato: 'pdf' },
    vaga,
    respostas: {
      idioma: 'pt',
      respostas: [
        { pergunta: 'apresentacao', titulo: 'Apresentação', texto: 'Sou dev front-end.', falta: null, editada: false },
        { pergunta: 'pretensao', titulo: 'Pretensão salarial', texto: '', falta: 'O perfil ainda não tem este dado.', editada: false },
      ],
    },
  };
}

function servico(lista: CandidaturaFaltaEnviar[], comPerfil = true) {
  return criarServicoExtensao(
    { faltaEnviar: () => Promise.resolve(lista) },
    { ler: () => Promise.resolve(comPerfil ? perfil : null) },
    { listar: () => Promise.resolve([{ pergunta: 'Você tem CNH?', texto: 'Sim, categoria B.' }]) },
  );
}

const lista = [
  candidatura(2, 'https://vagas.example.com/loja/2'),
  candidatura(1, 'https://vagas.example.com/loja/1', 'https://form.example.com/loja/1'),
];

describe('servico da extensão', () => {
  it('acha a candidatura pelo link de candidatura e manda só as respostas com texto', async () => {
    const busca = await servico(lista).buscar({ url: 'https://form.example.com/loja/1/apply' });
    expect(busca.preenchimento?.candidaturaId).toBe(1);
    expect(busca.preenchimento?.contato.email).toBe('juliane.demo@example.com');
    expect(busca.preenchimento?.curriculo).toEqual({ id: 7, nome: 'curriculo-juliane-demo.pdf', formato: 'pdf' });
    expect(busca.preenchimento?.respostas.map((r) => r.pergunta)).toEqual(['apresentacao']);
    expect(busca.faltaEnviar.map((c) => c.id)).toEqual([2, 1]);
    expect(busca.preenchimento?.respostasSalvas).toEqual([{ pergunta: 'Você tem CNH?', texto: 'Sim, categoria B.' }]);
  });

  it('acha também pelo link da vaga', async () => {
    const busca = await servico(lista).buscar({ url: 'https://vagas.example.com/loja/2' });
    expect(busca.preenchimento?.candidaturaId).toBe(2);
  });

  it('sem link parecido, devolve a lista para escolher', async () => {
    const busca = await servico(lista).buscar({ url: 'https://outro.example.com/form' });
    expect(busca.preenchimento).toBeNull();
    expect(busca.faltaEnviar).toHaveLength(2);
  });

  it('usa a candidatura escolhida no painel', async () => {
    const busca = await servico(lista).buscar({ url: 'https://outro.example.com/form', candidaturaId: 2 });
    expect(busca.preenchimento?.candidaturaId).toBe(2);
  });

  it('recusa candidatura que não está em Falta enviar', async () => {
    await expect(servico(lista).buscar({ url: 'https://outro.example.com', candidaturaId: 9 })).rejects.toMatchObject({
      status: 404,
      codigo: 'CANDIDATURA_NAO_ENCONTRADA',
    });
  });

  it('pede o perfil quando ele ainda não existe', async () => {
    const erro = await servico(lista, false)
      .buscar({ url: 'https://vagas.example.com/loja/2' })
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro).toMatchObject({ codigo: 'PERFIL_VAZIO' });
  });
});
