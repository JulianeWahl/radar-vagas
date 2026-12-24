// Diagnóstico da leitura do Telegram: lê os últimos dias de um grupo e diz, para cada mensagem, se viraria vaga e por quê.
// Serve para testar um grupo novo antes de marcá-lo no radar, ou para conferir os grupos já marcados.
//   npm run telegram:diagnostico                         os grupos marcados no radar
//   npm run telegram:diagnostico -- t.me/nome @outro     grupos públicos, pelo link ou pelo @
//   npm run telegram:diagnostico -- @nome --dias 60      outro período (padrão: 30 dias)
// Só lê, pelo mesmo cliente do radar: não entra no grupo, não grava nada no banco nem marca mensagem como lida.
// A saída mostra só títulos e motivos, nunca o texto inteiro.
import { fonteDoGrupo } from '@radar/contratos';
import { resolve } from 'node:path';
import { extrairVagas, limparLinha, motivoDeNaoParecerVaga } from '../dominio/extrair';
import { diasDesde } from '../dominio/idade';
import { avaliarVaga } from '../dominio/nota';
import { chaveDoCargo } from '../dominio/repetidas';
import { limparTexto } from '../dominio/texto';
import { carregarConfig } from '../infra/config';
import { criarPrisma } from '../infra/prisma';
import { criarRepositorioPerfil } from '../modulos/perfil/repositorio';
import { criarArquivosTelegram } from '../modulos/telegram/arquivos';
import { criarClienteTelegram, type MensagemDoTelegram } from '../modulos/telegram/cliente';

type Resultado = 'com nota' | 'descartada' | 'no radar' | 'não parece vaga';
type Registro = { titulo: string; motivo: string; resultado: Resultado };
type Diagnostico = {
  nome: string;
  marcado: boolean | null;
  mensagens: number;
  ultimaEm: Date | null;
  encaminhadas: number;
  soImagem: number;
  registros: Registro[];
  erro: string | null;
};

const LIMITE = 5000;

const argumentos = process.argv.slice(2);
const posicaoDias = argumentos.indexOf('--dias');
const dias = posicaoDias >= 0 ? Number(argumentos[posicaoDias + 1]) : 30;
if (!Number.isInteger(dias) || dias < 1 || dias > 365) throw new Error('Use --dias com um número de 1 a 365.');
const alvos = posicaoDias >= 0 ? argumentos.filter((_, i) => i !== posicaoDias && i !== posicaoDias + 1) : argumentos;

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const arquivos = criarArquivosTelegram(resolve(config.pastaDados, 'telegram'));
if (!(await arquivos.lerChaves()) || !arquivos.temSessao()) {
  throw new Error('O Telegram não está conectado neste computador. Rode npm run telegram:entrar antes.');
}

try {
  const perfil = await criarRepositorioPerfil(prisma).ler();
  if (!perfil) throw new Error('Sem perfil: a nota não tem com o que comparar. Salve o perfil no radar antes.');
  const gruposDoRadar = await prisma.grupoTelegram.findMany({ orderBy: { nome: 'asc' } });
  const marcados = gruposDoRadar.filter((g) => g.escolhido).map((g) => g.id);
  if (alvos.length === 0 && marcados.length === 0) throw new Error('Nenhum grupo marcado. Passe um link t.me/nome ou um @nome.');

  // O que já está no radar, para reconhecer as repetidas como a coleta reconhece.
  const noRadar = await prisma.vaga.findMany({ select: { fonte: true, idExterno: true, empresa: true, titulo: true } });
  const ids = new Set(noRadar.map((v) => `${v.fonte}|${v.idExterno}`));
  const cargos = new Set(noRadar.flatMap((v) => chaveDoCargo(v.empresa, v.titulo) ?? []));

  const agora = new Date();
  const desde = new Date(agora.getTime() - dias * 86_400_000);

  const classificar = (mensagem: MensagemDoTelegram, fonte: string): Registro[] => {
    const vagas = extrairVagas(mensagem.texto);
    if (vagas.length === 0) {
      const primeira = limparLinha(mensagem.texto.split('\n').find((l) => limparLinha(l) !== '') ?? '').slice(0, 80);
      const motivo = motivoDeNaoParecerVaga(limparTexto(mensagem.texto)) ?? 'cortada em partes que sozinhas não parecem vaga';
      return [{ titulo: primeira, motivo: mensagem.midia === 'photo' ? `${motivo}, com imagem` : motivo, resultado: 'não parece vaga' }];
    }
    return vagas.map((vaga, i) => {
      const idExterno = vagas.length > 1 ? `${mensagem.id}#${i + 1}` : String(mensagem.id);
      const chave = chaveDoCargo(vaga.empresa, vaga.titulo);
      const titulo = vaga.titulo.slice(0, 80);
      if (ids.has(`${fonte}|${idExterno}`)) return { titulo, motivo: 'já no radar', resultado: 'no radar' };
      if (chave && cargos.has(chave)) return { titulo, motivo: 'repetida de outra fonte', resultado: 'no radar' };
      if (chave) cargos.add(chave);
      const { descarte, nota } = avaliarVaga(
        { ...vaga, tags: [], resumida: true, colada: false, conferirGolpe: true, idade: { dias: diasDesde(mensagem.data, agora), publicada: true } },
        perfil,
      );
      return descarte ? { titulo, motivo: descarte, resultado: 'descartada' } : { titulo, motivo: `nota ${nota}`, resultado: 'com nota' };
    });
  };

  const diagnosticos = await criarClienteTelegram(arquivos).usar(async (sessao) => {
    const lista: Diagnostico[] = [];
    for (const alvo of alvos.length > 0 ? alvos : marcados) {
      try {
        const grupo = await sessao.grupo(alvo);
        const doRadar = gruposDoRadar.find((g) => g.id === grupo.id);
        const mensagens = await sessao.mensagens(alvo, { depoisDe: null, desde, limite: LIMITE });
        const { ultimaEm } = await sessao.atividade(alvo, desde, 20);
        const fonte = fonteDoGrupo(grupo.nome);
        lista.push({
          nome: grupo.nome,
          marcado: doRadar ? doRadar.escolhido : null,
          mensagens: mensagens.length,
          ultimaEm,
          encaminhadas: mensagens.filter((m) => m.encaminhada).length,
          soImagem: mensagens.filter((m) => m.texto.trim() === '' && m.midia !== null).length,
          registros: mensagens.filter((m) => m.texto.trim() !== '').flatMap((m) => classificar(m, fonte)),
          erro: null,
        });
      } catch (erro) {
        const motivo = erro instanceof Error ? erro.message : 'erro desconhecido';
        lista.push({ nome: alvo, marcado: null, mensagens: 0, ultimaEm: null, encaminhadas: 0, soImagem: 0, registros: [], erro: motivo });
      }
    }
    return lista;
  });

  const data = (d: Date | null) => (d ? d.toLocaleDateString('pt-BR') : '–');
  const contar = (d: Diagnostico, resultado: Resultado) => d.registros.filter((r) => r.resultado === resultado).length;

  console.log(`\nÚltimos ${dias} dias.\n`);
  console.log('| Grupo | No radar | Última mensagem | Mensagens | Viram vaga com nota | Descartadas pela nota | Já no radar | Não pareciam vaga |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const d of diagnosticos) {
    const marcado = d.marcado === null ? 'não está' : d.marcado ? 'marcado' : 'desmarcado';
    if (d.erro) console.log(`| ${d.nome} | – | erro: ${d.erro} | – | – | – | – | – |`);
    else
      console.log(
        `| ${d.nome} | ${marcado} | ${data(d.ultimaEm)} | ${d.mensagens} | ${contar(d, 'com nota')} | ${contar(d, 'descartada')} | ${contar(d, 'no radar')} | ${contar(d, 'não parece vaga')} |`,
      );
  }

  for (const d of diagnosticos.filter((d) => !d.erro && d.mensagens > 0)) {
    console.log(`\n## ${d.nome}`);
    console.log(`  encaminhadas: ${d.encaminhadas}, só imagem (sem legenda, ainda não lidas): ${d.soImagem}`);
    for (const resultado of ['com nota', 'descartada', 'não parece vaga'] as const) {
      const doTipo = d.registros.filter((r) => r.resultado === resultado);
      if (doTipo.length === 0) continue;
      console.log(`  ${resultado}:`);
      for (const r of doTipo.slice(0, 8)) console.log(`    - "${r.titulo}" → ${r.motivo}`);
      if (doTipo.length > 8) console.log(`    ... e mais ${doTipo.length - 8}`);
    }
  }
} finally {
  await prisma.$disconnect();
}
