// Relê com o leitor atual os alertas já lidos de um site, depois de corrigir o leitor para um formato novo.
//   npm run gmail:reler -- linkedin              os e-mails do LinkedIn dos últimos 30 dias
//   npm run gmail:reler -- gupy --dias 60        outro site e outro período
// Grava as vagas que faltavam e atualiza o registro de cada e-mail. Não apaga nada do banco: uma vaga lida errado antes
// continua onde estava (pule-a na tela). Mostra só contagens: nenhum endereço, assunto ou conteúdo aparece no terminal.
import { interpretarAlerta } from '../fontes/alertas';
import { carregarConfig } from '../infra/config';
import { criarPrisma } from '../infra/prisma';
import { criarRepositorioAlertas } from '../modulos/alertas/repositorio';
import { criarAvaliarVagas } from '../modulos/avaliacao/servico';
import { criarArquivosGmail } from '../modulos/gmail/arquivos';
import { clienteGoogle } from '../modulos/gmail/google';
import { criarServicoGmail } from '../modulos/gmail/servico';
import { criarRepositorioPerfil } from '../modulos/perfil/repositorio';

const argumentos = process.argv.slice(2);
const posicaoDias = argumentos.indexOf('--dias');
const dias = posicaoDias >= 0 ? Number(argumentos[posicaoDias + 1]) : 30;
if (!Number.isInteger(dias) || dias < 1 || dias > 120) throw new Error('Use --dias com um número de 1 a 120.');
const fonte = argumentos.find((_, i) => posicaoDias < 0 || (i !== posicaoDias && i !== posicaoDias + 1));
if (!fonte) throw new Error('Diga o site: npm run gmail:reler -- linkedin');

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const gmail = criarServicoGmail({
  arquivos: criarArquivosGmail(config.pastaDados),
  google: clienteGoogle,
  redirectUri: `http://127.0.0.1:${config.portaSite}/api/gmail/retorno`,
  contaEsperada: config.contaGmail,
});
const repositorio = criarRepositorioAlertas(prisma);

try {
  const ids = await repositorio.lidosDaFonte(fonte, new Date(Date.now() - dias * 86_400_000));
  const token = ids.length > 0 ? await gmail.tokenDeAcesso() : '';
  const total = { reconhecidos: 0, naoReconhecidos: 0, vagas: 0, novas: 0, atualizadas: 0 };
  for (const id of ids) {
    const alerta = interpretarAlerta(await clienteGoogle.lerMensagemBruta(token, id));
    const resumo = await repositorio.regravar(id, alerta);
    if (alerta.vagas) total.reconhecidos++;
    else total.naoReconhecidos++;
    total.vagas += alerta.vagas?.length ?? 0;
    total.novas += resumo.novas;
    total.atualizadas += resumo.atualizadas;
  }
  if (total.novas > 0) await criarAvaliarVagas(prisma, criarRepositorioPerfil(prisma))();
  console.log(`E-mails de ${fonte} relidos (últimos ${dias} dias): ${ids.length}.`);
  console.log(`Reconhecidos: ${total.reconhecidos}. Não reconhecidos: ${total.naoReconhecidos}.`);
  console.log(`Vagas lidas: ${total.vagas}. Novas no radar: ${total.novas}. Atualizadas: ${total.atualizadas}.`);
} finally {
  await prisma.$disconnect();
}
