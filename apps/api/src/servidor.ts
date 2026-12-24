import { resolve } from 'node:path';
import { FONTE_DISCORD, FONTE_EMAIL, FONTE_TELEGRAM } from '@radar/contratos';
import { criarApp } from './app';
import { criarLeitorDeImagem } from './modulos/analisar/ocr';
import { criarRepositorioAnalise } from './modulos/analisar/repositorio';
import { criarServicoAnalise } from './modulos/analisar/servico';
import { criarRepositorioAlertas } from './modulos/alertas/repositorio';
import { criarLeitorDeAlertas } from './modulos/alertas/servico';
import { fontes } from './fontes';
import { carregarConfig } from './infra/config';
import { registrarErro } from './infra/logs';
import { criarPrisma } from './infra/prisma';
import { criarAvaliarVagas } from './modulos/avaliacao/servico';
import { criarRepositorioCandidaturas } from './modulos/candidaturas/repositorio';
import { criarServicoCandidaturas } from './modulos/candidaturas/servico';
import { criarRepositorioColetas } from './modulos/coletas/repositorio';
import { criarColetaAutomatica } from './modulos/coletas/automatica';
import { criarServicoColetas, type LeitorDeMensagens } from './modulos/coletas/servico';
import { criarRepositorioCurriculos } from './modulos/curriculos/repositorio';
import { criarServicoCurriculos } from './modulos/curriculos/servico';
import { criarArquivoEmpresas } from './modulos/empresas/arquivo';
import { criarServicoEmpresas } from './modulos/empresas/servico';
import { criarVagasDasEmpresas } from './modulos/empresas/vagas';
import { criarAvisosDeEmpresas } from './modulos/empresas/avisos';
import { criarArquivosGmail } from './modulos/gmail/arquivos';
import { clienteGoogle } from './modulos/gmail/google';
import { criarRepositorioExtensao } from './modulos/extensao/repositorio';
import { criarServicoExtensao } from './modulos/extensao/servico';
import { criarRepositorioRespostasSalvas } from './modulos/respostas-salvas/repositorio';
import { criarServicoGmail } from './modulos/gmail/servico';
import { criarRepositorioPerfil } from './modulos/perfil/repositorio';
import { criarServicoPerfil } from './modulos/perfil/servico';
import { criarRepositorioRespostas } from './modulos/respostas/repositorio';
import { criarServicoRespostas } from './modulos/respostas/servico';
import { criarArquivosTelegram } from './modulos/telegram/arquivos';
import { criarClienteTelegram } from './modulos/telegram/cliente';
import { criarRepositorioTelegram } from './modulos/telegram/repositorio';
import { criarServicoTelegram } from './modulos/telegram/servico';
import { criarClienteDiscord } from './modulos/discord/cliente';
import { criarRepositorioDiscord } from './modulos/discord/repositorio';
import { criarServicoDiscord, criarServicoDiscordDesligado } from './modulos/discord/servico';
import { criarBancoDaSincronizacao } from './modulos/sincronizacao/banco';
import { criarArquivoDeEstado } from './modulos/sincronizacao/estado';
import { criarServicoSincronizacao } from './modulos/sincronizacao/servico';
import { criarRepositorioTop } from './modulos/top/repositorio';
import { criarServicoTop } from './modulos/top/servico';
import { criarRepositorioVagas } from './modulos/vagas/repositorio';
import { criarServicoVagas } from './modulos/vagas/servico';

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const repositorioVagas = criarRepositorioVagas(prisma);
const perfis = criarRepositorioPerfil(prisma);
const avaliar = criarAvaliarVagas(prisma, perfis);
const vagas = criarServicoVagas(repositorioVagas, avaliar);
const curriculos = criarServicoCurriculos(criarRepositorioCurriculos(prisma), resolve(config.pastaDados, 'curriculos'));
const respostas = criarServicoRespostas(criarRepositorioRespostas(prisma), vagas, perfis, curriculos);
const candidaturas = criarServicoCandidaturas(criarRepositorioCandidaturas(prisma), vagas, respostas, curriculos);
const listasDeEmpresas = {
  curada: criarArquivoEmpresas(config.arquivoEmpresas),
  acompanhadas: criarArquivoEmpresas(resolve(config.pastaDados, 'empresas-acompanhadas.json'), { opcional: true }),
};

// O Google volta pelo endereço do site, que repassa /api para a API: o navegador fica numa origem só.
const gmail = criarServicoGmail({
  arquivos: criarArquivosGmail(config.pastaDados),
  google: clienteGoogle,
  redirectUri: `http://127.0.0.1:${config.portaSite}/api/gmail/retorno`,
  contaEsperada: config.contaGmail,
});
const alertas = criarLeitorDeAlertas(gmail, clienteGoogle, criarRepositorioAlertas(prisma));

const arquivosTelegram = criarArquivosTelegram(resolve(config.pastaDados, 'telegram'));
const telegram = criarServicoTelegram(
  arquivosTelegram,
  criarClienteTelegram(arquivosTelegram),
  criarRepositorioTelegram(prisma),
  config.gruposIniciaisTelegram,
  avaliar,
);

// O leitor do Discord (fase 17) é opcional e fica desligado sem DISCORD_LIGADO=sim. Ligado, o bot só lê os canais do .env;
// sem token ou sem canal, o cartão da tela Sistema explica o que falta.
const discord = config.discordLigado
  ? criarServicoDiscord(
      config.discord && { canais: config.discord.canais, ignorados: config.discord.ignorados },
      config.discord && criarClienteDiscord(config.discord.token),
      criarRepositorioDiscord(prisma),
      avaliar,
    )
  : criarServicoDiscordDesligado();

const respostasSalvas = criarRepositorioRespostasSalvas(prisma);
const leitores: LeitorDeMensagens[] = [
  { id: FONTE_EMAIL, ler: () => alertas.ler() },
  { id: FONTE_TELEGRAM, ler: () => telegram.ler() },
  ...(config.discordLigado ? [{ id: FONTE_DISCORD, ler: () => discord.ler() }] : []),
];
const coletas = criarServicoColetas(fontes, repositorioVagas, criarRepositorioColetas(prisma), avaliar, leitores);

const app = criarApp(
  {
    verificarBanco: () => prisma.$queryRaw`SELECT 1`,
    vagas,
    coletas,
    perfil: criarServicoPerfil(perfis, avaliar),
    respostas,
    curriculos,
    candidaturas,
    empresas: criarServicoEmpresas(
      listasDeEmpresas,
      vagas,
      candidaturas,
      criarVagasDasEmpresas(prisma),
      criarAvisosDeEmpresas(resolve(config.pastaDados, 'empresas-avisos.json')),
    ),
    gmail,
    alertas,
    top: criarServicoTop(criarRepositorioTop(prisma), perfis),
    extensao: criarServicoExtensao(criarRepositorioExtensao(prisma), perfis, respostasSalvas),
    respostasSalvas,
    telegram,
    discord,
    sincronizacao: criarServicoSincronizacao({
      banco: criarBancoDaSincronizacao(prisma),
      arquivoDeEstado: criarArquivoDeEstado(config.pastaDados),
      pastaDados: config.pastaDados,
      pasta: config.pastaSincronizacao,
    }),
    analise: criarServicoAnalise(criarRepositorioAnalise(prisma), perfis, avaliar, criarLeitorDeImagem(resolve(config.pastaDados, 'ocr'))),
  },
  config.portaSite,
);

app.listen(config.porta, '127.0.0.1', (erro) => {
  if (erro) {
    registrarErro(`Não foi possível abrir a porta ${config.porta}`, erro);
    process.exit(1);
  }
  console.log(`API em http://127.0.0.1:${config.porta}`);
});

// A nota depende da idade da vaga, então muda com o passar dos dias, mesmo sem coleta.
setInterval(
  () => {
    avaliar().catch((erro: unknown) => registrarErro('Não foi possível recalcular as notas', erro));
  },
  60 * 60 * 1000,
);

// Os pesos podem ter mudado desde a última vez que a API subiu.
try {
  if ((await avaliar()) === null) console.log('Ainda não há perfil, então as vagas ficam sem nota. Preencha a tela Perfil.');
} catch (erro) {
  registrarErro('Não foi possível recalcular as notas', erro);
}

// Vagas novas sem precisar clicar: as mensagens (e-mails, Telegram, Discord) a cada 30 minutos e os sites
// (GitHub, ProgramaThor, Greenhouse) a cada 3 horas, ou o que estiver no .env. Confere a cada minuto, então um
// computador que dormiu coleta logo depois de acordar. As coletas pelo botão contam no intervalo.
if (config.coletaAutomatica) {
  const automatica = criarColetaAutomatica(coletas, [
    { nome: 'mensagens', ids: leitores.map((l) => l.id), minutos: config.minutosMensagens },
    { nome: 'sites', ids: fontes.map((f) => f.id), minutos: config.minutosSites },
  ]);
  const verificar = async () => {
    for (const { grupo, resultado } of await automatica.verificar()) {
      if (resultado === 'coletou') console.log(`Coleta automática (${grupo}) feita. O resumo fica na tela Sistema.`);
    }
  };
  void verificar();
  setInterval(() => void verificar(), 60 * 1000);
} else {
  console.log('Coleta automática desligada (COLETA_AUTOMATICA=nao).');
}
