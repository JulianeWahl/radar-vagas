import { esquemaPerfil, type Perfil } from '@radar/contratos';
import { describe, expect, it, vi } from 'vitest';
import type { RepositorioAnalise } from './repositorio';
import { criarServicoAnalise } from './servico';

const perfil = esquemaPerfil.parse({
  nome: 'Juliane Demo',
  anosExperiencia: 1,
  cursoConcluido: true,
  cidadesProximas: ['Recife'],
  habilidades: [{ nome: 'React', sinonimos: [], grupo: 'principal', foco: true }],
  idiomas: [{ nome: 'Inglês', nivel: 'intermediario' }],
});

function montar({ comPerfil = true, mesma = null }: { comPerfil?: boolean; mesma?: Awaited<ReturnType<RepositorioAnalise['buscarMesma']>> } = {}) {
  const repositorio = {
    buscarMesma: vi.fn(() => Promise.resolve(mesma)),
    salvar: vi.fn(() => Promise.resolve({ vagaId: 9, jaExistia: mesma !== null })),
  } satisfies RepositorioAnalise;
  const avaliar = vi.fn(() => Promise.resolve(1));
  const lerImagem = vi.fn(() => Promise.resolve('  Vaga: Dev Jr \n\n\n\nRemoto  '));
  const perfis = { ler: () => Promise.resolve<Perfil | null>(comPerfil ? perfil : null) };
  return { servico: criarServicoAnalise(repositorio, perfis, avaliar, lerImagem), repositorio, avaliar };
}

const TEXTO = `Vaga: Desenvolvedora Front-end Júnior
Empresa: Loja Fictícia
Remoto, CLT. Requisitos: React.
Interessadas chamem no privado e mandem o CPF.
https://vagas.exemplo.test/jobs/7

-----

Vaga: Engenheiro de Dados Sênior
Empresa: Exemplo Co
Híbrido, PJ. Requisitos: Spark.`;

describe('analisar', () => {
  it('lê cada vaga e dá a mesma nota do radar, com o alerta de golpe, sem salvar nada', async () => {
    const { servico, repositorio, avaliar } = montar();
    const { vagas } = await servico.analisar(TEXTO);
    expect(vagas.map((v) => [v.titulo, v.empresa, v.link])).toEqual([
      ['Desenvolvedora Front-end Júnior', 'Loja Fictícia', 'https://vagas.exemplo.test/jobs/7'],
      ['Engenheiro de Dados Sênior', 'Exemplo Co', null],
    ]);
    const [primeira, segunda] = vagas;
    expect(primeira?.avaliacao?.nota).toBeGreaterThan(segunda?.avaliacao?.nota ?? 100);
    expect(primeira?.avaliacao?.avisos).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Pode ser golpe: Pede dados pessoais/), expect.stringMatching(/^Pode ser golpe: Pede contato no privado/)]),
    );
    // Analisada por você: nunca descartada, mesmo sênior.
    expect(segunda?.avaliacao?.descarte).toBeNull();
    expect(repositorio.salvar).not.toHaveBeenCalled();
    expect(avaliar).not.toHaveBeenCalled();
  });

  it('sem perfil, mostra a vaga sem nota', async () => {
    const { vagas } = await montar({ comPerfil: false }).servico.analisar(TEXTO);
    expect(vagas[0]?.avaliacao).toBeNull();
  });

  it('avisa quando a vaga já está no radar', async () => {
    const { vagas } = await montar({ mesma: { id: 4, titulo: 'Front-end Jr', situacao: 'nova', fonte: 'manual' } }).servico.analisar(TEXTO);
    expect(vagas[0]?.jaNoRadar).toEqual({ id: 4, titulo: 'Front-end Jr', situacao: 'nova' });
  });

  it('texto curto com cargo, que você colou de propósito, vira uma vaga', async () => {
    expect((await montar().servico.analisar('Dev React Jr')).vagas).toHaveLength(1);
  });
});

describe('salvar', () => {
  it('grava com o link normalizado e recalcula as notas', async () => {
    const { servico, repositorio, avaliar } = montar();
    await servico.salvar({ titulo: ' Dev React Jr ', empresa: 'Loja Fictícia', local: null, link: 'https://vagas.exemplo.test/jobs/7?utm_source=x', descricao: 'Vaga remota.' });
    expect(repositorio.salvar).toHaveBeenCalledWith(
      expect.objectContaining({ idExterno: 'https://vagas.exemplo.test/jobs/7', titulo: 'Dev React Jr', niveis: ['junior'], modelo: 'remoto', resumida: true }),
    );
    expect(avaliar).toHaveBeenCalled();
  });

  it('sem link, grava com um id próprio e o link vazio', async () => {
    const { servico, repositorio } = montar();
    await servico.salvar({ titulo: 'Dev React Jr', empresa: 'Loja Fictícia', local: null, link: null, descricao: 'Vaga remota.' });
    expect(repositorio.salvar).toHaveBeenCalledWith(expect.objectContaining({ url: null, idExterno: expect.stringMatching(/^sem-link:/) as string }));
  });

  it('vaga que já existia só ganha origem, sem recalcular', async () => {
    const { servico, avaliar } = montar({ mesma: { id: 4, titulo: 'x', situacao: 'nova', fonte: 'manual' } });
    expect(await servico.salvar({ titulo: 'Dev', empresa: null, local: null, link: 'https://exemplo.test/a', descricao: 'x' })).toEqual({ vagaId: 9, jaExistia: true });
    expect(avaliar).not.toHaveBeenCalled();
  });

  it('limpa o texto lido da imagem', async () => {
    expect(await montar().servico.lerImagem(Buffer.from('x'))).toEqual({ texto: 'Vaga: Dev Jr\n\nRemoto' });
  });
});
