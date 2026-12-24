// Preenche um banco vazio com dados fictícios: o perfil da Juliane Demo, vagas, um currículo e candidaturas.
// Serve para conhecer o sistema e para as imagens do README. Não roda num banco que já tem dados.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { esquemaPerfil, type Modelo, type Nivel } from '@radar/contratos';
import type { VagaColetada } from '../fontes/fonte';
import { carregarConfig } from '../infra/config';
import { criarPrisma } from '../infra/prisma';
import { criarAvaliarVagas } from '../modulos/avaliacao/servico';
import { criarRepositorioCandidaturas } from '../modulos/candidaturas/repositorio';
import { criarServicoCandidaturas } from '../modulos/candidaturas/servico';
import { criarRepositorioCurriculos } from '../modulos/curriculos/repositorio';
import { criarServicoCurriculos } from '../modulos/curriculos/servico';
import { criarRepositorioPerfil } from '../modulos/perfil/repositorio';
import { criarRepositorioRespostas } from '../modulos/respostas/repositorio';
import { criarServicoRespostas } from '../modulos/respostas/servico';
import { criarRepositorioVagas } from '../modulos/vagas/repositorio';
import { criarServicoVagas } from '../modulos/vagas/servico';

type VagaDemo = {
  idExterno: string;
  diasAtras: number;
  titulo: string;
  empresa: string;
  local: string;
  modelo: Modelo;
  niveis: Nivel[];
  tags: string[];
  descricao: string;
};

const lerJson = (arquivo: string): unknown => JSON.parse(readFileSync(resolve(import.meta.dirname, arquivo), 'utf8'));
const perfil = esquemaPerfil.parse(lerJson('../../perfil-demo.json'));
const vagasDemo = lerJson('../../demo/vagas.json') as VagaDemo[];

const DIA = 86_400_000;
const atras = (dias: number, hora = 10) => {
  const data = new Date(Date.now() - dias * DIA);
  data.setHours(hora, 0, 0, 0);
  return data;
};

// Um PDF mínimo e válido, para o download funcionar.
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj ' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj ' +
    '4 0 obj<</Length 64>>stream\nBT /F1 14 Tf 20 50 Td (Curriculo ficticio da Juliane Demo) Tj ET\nendstream endobj ' +
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
try {
  if ((await prisma.perfil.count()) > 0 || (await prisma.vaga.count()) > 0) {
    console.error('Este banco já tem dados. A demonstração só roda num banco vazio, para não misturar com os seus.');
    console.error('Para usá-la, aponte DATABASE_URL no .env para outro banco, como radar_demo.');
    process.exitCode = 1;
  } else {
    let relogio = new Date();
    const perfis = criarRepositorioPerfil(prisma);
    const avaliar = criarAvaliarVagas(prisma, perfis);
    const repositorioVagas = criarRepositorioVagas(prisma);
    const vagas = criarServicoVagas(repositorioVagas, avaliar);
    const curriculos = criarServicoCurriculos(criarRepositorioCurriculos(prisma), resolve(config.pastaDados, 'curriculos'));
    const respostas = criarServicoRespostas(criarRepositorioRespostas(prisma), vagas, perfis, curriculos);
    const candidaturas = criarServicoCandidaturas(criarRepositorioCandidaturas(prisma), vagas, respostas, curriculos, () => relogio);

    await perfis.salvar(perfil);
    const coletadas: VagaColetada[] = vagasDemo.map(({ diasAtras, ...vaga }) => ({
      ...vaga,
      url: `https://example.com/vagas/${vaga.idExterno}`,
      urlCandidatura: null,
      resumida: false,
      publicadaEm: atras(diasAtras),
    }));
    await repositorioVagas.gravarColetadas('demo', { vagas: coletadas, completa: true });
    await vagas.adicionar({
      url: 'https://example.com/colada/trainee-acessibilidade',
      titulo: 'Trainee em Acessibilidade Digital',
      empresa: 'Instituto Exemplo',
      descricao: 'Vaga fictícia colada pela tela "Adicionar vaga".\n\nPrograma de trainee remoto para revisar a acessibilidade de sites em React, com HTML semântico e testes com leitor de tela.',
    });
    await avaliar();

    const curriculo = await curriculos.enviar({ nome: 'curriculo-juliane-demo.pdf', idioma: 'pt' }, PDF);
    const porTitulo = async (titulo: string) => {
      const vaga = await prisma.vaga.findFirstOrThrow({ where: { titulo } });
      return vaga.id;
    };
    // Cada candidatura com uma história: o relógio anda para as datas ficarem coerentes.
    const historias: { titulo: string; passos: [number, 'enviada' | 'respondeu' | 'entrevista' | 'cobranca', string?][] }[] = [
      { titulo: 'Pessoa Desenvolvedora Full Stack Júnior', passos: [[10, 'enviada'], [7, 'respondeu', 'A recrutadora pediu um teste.'], [3, 'entrevista']] },
      { titulo: 'Desenvolvedor(a) Back-end Júnior', passos: [[15, 'enviada'], [14, 'cobranca', 'Mandei e-mail para o time de pessoas.']] },
      { titulo: 'Junior Frontend Engineer', passos: [] },
    ];
    for (const { titulo, passos } of historias) {
      relogio = atras((passos[0]?.[0] ?? 1) + 1);
      const { id } = await candidaturas.autorizar(await porTitulo(titulo), { idioma: titulo.startsWith('Junior') ? 'en' : 'pt', curriculoId: curriculo.id });
      for (const [dias, passo, observacao] of passos) {
        relogio = atras(dias, 15);
        const extra = observacao ? { observacao } : {};
        if (passo === 'cobranca') await candidaturas.cobrar(id, extra);
        else await candidaturas.mudarStatus(id, { status: passo, ...extra });
      }
    }
    await vagas.pular(await porTitulo('Desenvolvedor Front-end Pleno'), 'Nível acima do meu');
    console.log(`Demonstração pronta: perfil da Juliane Demo, ${vagasDemo.length + 1} vagas, 1 currículo e 3 candidaturas. Rode npm run dev.`);
  }
} finally {
  await prisma.$disconnect();
}
