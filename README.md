# Radar de Vagas

[![CI](https://github.com/JulianeWahl/radar-vagas/actions/workflows/ci.yml/badge.svg)](https://github.com/JulianeWahl/radar-vagas/actions/workflows/ci.yml)

**[Ver demonstração](https://radar-vagas-psi.vercel.app/)**: o radar funcionando com dados fictícios, direto no navegador.

Sistema pessoal que reúne vagas júnior de desenvolvimento, dá uma nota para cada uma, prepara as respostas da candidatura e guarda o histórico. **O sistema prepara, a pessoa autoriza: nada é enviado sem o clique dela.**

Roda só no seu computador. Feito com React, TypeScript, Express, PostgreSQL e Prisma.

![Top 10 de hoje: as melhores vagas do dia, com nota, motivos e o bloco Falta enviar](docs/imagens/top.png)

*As imagens usam dados fictícios, os mesmos do `npm run demo`.*

**[Demonstração pública](https://radar-vagas-psi.vercel.app/):** roda no navegador, sem API e sem banco, com os dados fictícios da Juliane Demo. Dá para navegar por todas as telas e testar as ações, que valem só até recarregar a página. Gmail, Telegram, a busca de vagas, a leitura de prints e a extensão ficam desligados.

## O que ele faz

| | |
| --- | --- |
| **Top 10 de hoje** | A tela inicial: as 10 melhores vagas do dia, de todas as fontes, com no máximo uma por empresa. "Autorizar e abrir" abre o site da vaga com as respostas prontas para copiar. |
| **Fila de vagas** | Busca vagas em repositórios do GitHub, ou você cola uma vaga, e mostra da maior nota para a menor. Cada nota diz de onde veio cada ponto. |
| **Respostas prontas** | Monta apresentação, motivo e experiência a partir do seu perfil, em português ou inglês. O que falta aparece como "Você precisa preencher", nunca inventado. |
| **Candidaturas** | Ao autorizar, guarda uma cópia da vaga, das respostas e do currículo usado. Linha do tempo de status e aviso para cobrar depois de 7 dias sem novidade. |
| **Quem me respondeu?** | Você cola a mensagem da empresa e ele acha a candidatura, com o motivo. Na dúvida, mostra até 3 e deixa você escolher. Avisa se a mensagem parece golpe. |

| Fila completa | Página de uma vaga |
| --- | --- |
| ![Fila de vagas com a nota de cada uma e os motivos](docs/imagens/fila.png) | ![Página de uma vaga: nota com motivos, descrição e respostas](docs/imagens/vaga.png) |

| Candidatura com linha do tempo | Quem me respondeu, com alerta de golpe |
| --- | --- |
| ![Respostas enviadas, currículo e linha do tempo](docs/imagens/candidatura.png) | ![Mensagem que pede taxa pelo Pix gera alerta de golpe](docs/imagens/quem-respondeu.png) |

<img src="docs/imagens/celular-escuro.png" alt="Top 10 no celular, com tema escuro" width="240" align="right">

Funciona com teclado, a partir de 360 px de largura e nos temas claro e escuro, que seguem o do sistema.

<br clear="right">

### Design system

As cores, fontes, medidas e sombras são tokens em variáveis CSS ligadas ao Tailwind, com o tema claro e o escuro saindo do mesmo token. As telas usam só componentes próprios (Botão, Campo, Card, Selo de nota, Modal e outros), sem biblioteca pronta. A tela **Design System** mostra cada um nos dois temas, lado a lado.

![Tela Design System: botões e campos nos temas claro e escuro](docs/imagens/design-system.png)

## Como rodar

Você precisa do [Node.js 24](https://nodejs.org) (24.11 ou mais novo) e do [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto.

1. Copie `.env.example` para `.env` e troque a senha nas duas linhas em que ela aparece.
2. Instale e preencha com os dados de demonstração:

   ```
   npm install
   npm run demo
   ```

3. Suba a API e o site:

   ```
   npm run dev
   ```

4. Abra <http://127.0.0.1:5173>.

`Ctrl+C` encerra a API e o site. O banco continua no Docker; para pará-lo, use `npm run banco:parar`.

### Abrir com dois cliques

No Windows, depois do primeiro `npm install`, dê dois cliques em `iniciar-radar.bat`. Ele confere o Docker Desktop, sobe o banco, a API e o site e abre o navegador quando tudo responde. Se o radar já estiver aberto, ele só abre o navegador. Fechar a janela desliga a API e o site.

Com a API aberta, o radar busca vagas sozinho: os alertas por e-mail, o Telegram e o Discord a cada 30 minutos, e os sites (GitHub, ProgramaThor e Greenhouse) a cada 3 horas. As buscas pelo botão contam no intervalo, e o botão **Buscar vagas novas** continua buscando tudo na hora. Os intervalos mudam no `.env`, em minutos: `COLETA_MENSAGENS_MINUTOS` (5 a 1440) e `COLETA_SITES_MINUTOS` (15 a 1440). Quando uma busca automática traz vagas novas, a tela aberta se atualiza e mostra o mesmo aviso do botão, começando com "Busca automática:"; o site confere uma vez por minuto, só com a aba visível. Para buscar só pelo botão, ponha `COLETA_AUTOMATICA=nao` no `.env`.

O `npm run demo` cria a Juliane Demo, 21 vagas, um currículo e 3 candidaturas, tudo fictício. Ele só roda num banco vazio, para não misturar com dados seus. Para usar o sistema de verdade, pule esse passo e preencha a tela **Perfil**.

### Se algo der errado

| Mensagem | O que fazer |
| --- | --- |
| `crie o arquivo .env a partir do .env.example` | Faça o passo 1. |
| `port is already allocated`, `Port 5173 is already in use` ou `Não foi possível abrir a porta 3333` | Outro programa usa a porta. No `.env`, troque `PORTA_BANCO` (e a porta no `DATABASE_URL`), `PORTA_API` ou `PORTA_SITE`. |
| `Cannot connect to the Docker daemon` | Abra o Docker Desktop e espere ele ficar pronto. |
| `npm warn install-scripts` no `npm install` | Pode ignorar. O npm não roda scripts de dependências sem aprovação, e o projeto não precisa deles. |
| `Este banco já tem dados` | O `npm run demo` só roda num banco vazio. Seus dados continuam lá. |

### Instalar num segundo computador

Para usar o radar também no notebook, com os mesmos dados do PC:

1. Instale o [Node.js 24](https://nodejs.org), o [Docker Desktop](https://www.docker.com/products/docker-desktop/) e o [Git](https://git-scm.com). Abra o Docker Desktop uma vez e espere ele ficar pronto.
2. Clone o projeto e entre na pasta:

   ```
   git clone https://github.com/JulianeWahl/radar-vagas.git
   cd radar-vagas
   ```

3. Copie `.env.example` para `.env` e troque a senha do banco nas duas linhas em que ela aparece. Pode ser diferente da do PC: cada computador tem o próprio banco. Preencha também:
   - `PASTA_SINCRONIZACAO`, com a pasta dos pacotes, como `G:/Meu Drive/Radar de Vagas`;
   - `GMAIL_CONTA` e `TELEGRAM_GRUPOS_INICIAIS`, iguais aos do PC, se for usar Gmail e Telegram aqui;
   - `COLETA_AUTOMATICA=nao`, se preferir que só o PC busque vagas sozinho.
4. Rode `npm install`. Não rode `npm run demo`: o banco do notebook precisa começar vazio.
5. Dê dois cliques em `iniciar-radar.bat`. Ele cria o banco, aplica as migrações e abre o radar no navegador.
6. No PC, exporte em **Sistema → Sincronização**. No notebook, espere o Drive baixar o arquivo, escolha "O mais novo da pasta", digite a senha e clique em **Importar**. Com o banco vazio, o importar não pede para descartar nada.
7. Gmail e Telegram não vêm no pacote. Conecte cada um de novo neste computador:
   - **Gmail:** a credencial `dados/gmail-credencial.json` não vai no pacote. Há dois jeitos de trazê-la. Um é copiar o arquivo do PC à mão, por pen drive, para a pasta `dados/` do notebook, e apagar a cópia do pen drive depois. O outro é criar um cliente novo no mesmo projeto do Google Cloud (APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth → App para computador) e salvar o JSON baixado como `dados/gmail-credencial.json`. Depois, clique em **Conectar Gmail** na tela Sistema. O token criado vale só para este computador.
   - **Telegram:** rode `npm run telegram:entrar`. As chaves de my.telegram.org são as mesmas, e o login cria uma sessão nova, só deste computador. Ela aparece no app do Telegram, em Configurações → Dispositivos.

Os dois computadores precisam estar na mesma versão: antes de sincronizar, rode `git pull` nos dois.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o banco, aplica as migrações e inicia API e site |
| `npm run demo` | Preenche um banco vazio com dados fictícios |
| `npm run build:demo` | Gera a demonstração pública em `apps/web/dist-demo`, sem API e sem banco |
| `npm run demo:conferir` | Procura os seus dados reais (nome, e-mails, telefone e links do perfil) no build da demonstração, sem mostrá-los |
| `npm run demo:fotografar -w @radar/api -- http://127.0.0.1:3334` | Atualiza os dados fictícios da demonstração a partir de uma API rodando no banco do `npm run demo` |
| `npm run sincronizar:exportar` | Grava os seus dados num pacote criptografado em `PASTA_SINCRONIZACAO`, para levar ao outro computador |
| `npm run sincronizar:importar` | Traz o pacote mais novo da pasta, ou um arquivo: `npm run sincronizar:importar -- CAMINHO`. Recusa trocar mudanças daqui sem `-- --substituir` |
| `npm run telegram:entrar` | Conecta o radar à sua conta do Telegram, só para leitura (você digita o código no terminal) |
| `npm run telegram:diagnostico` | Lê os últimos 30 dias dos grupos marcados e diz quantas mensagens viraram vaga e por que as outras não. Para testar um grupo público antes de marcá-lo: `npm run telegram:diagnostico -- t.me/nome` ou `-- @nome`; outro período: `-- --dias 60` |
| `npm run gmail:amostras -w @radar/api` | Guarda em `dados/amostras/` um alerta real de cada site, para ajustar um leitor ao formato real. Mostra só contagens. Apague a pasta depois |
| `npm run gmail:reler -w @radar/api -- linkedin` | Relê com o leitor atual os alertas já lidos de um site (padrão: 30 dias; outro período: `-- linkedin --dias 60`). Grava as vagas que faltavam, sem apagar nada |
| `npm run lint` | Procura problemas no código |
| `npm run typecheck` | Confere os tipos |
| `npm test` | Roda os testes, sem precisar do banco |
| `npm run test:banco` | Testa a gravação em um banco separado (`radar_vagas_teste`) |
| `npm run migracao -w @radar/api` | Cria uma migração depois de mudar o `schema.prisma`. Recusa rodar no `radar_vagas`, o banco real: aponte `DATABASE_URL` para um banco de teste antes |
| `npm run build -w @radar/extensao` | Gera a extensão em `apps/extensao/dist` |
| `npm run paginas -w @radar/extensao` | Abre as páginas de teste da extensão em `http://127.0.0.1:5180` |

O [CI](.github/workflows/ci.yml) roda lint, tipos, os dois grupos de testes e o build do site e da extensão a cada push.

## Como usar

### Coletar vagas

Na tela **Fila**, clique em "Buscar vagas novas". As fontes são as issues abertas de cinco repositórios (frontendbr/vagas, backend-br/vagas, pydevbr/vagas, react-brasil/vagas e velrino/jobs) o RSS público do ProgramaThor (`programathor.com.br/jobs.rss`, só as vagas dos últimos 60 dias) e os quadros do Greenhouse de sete empresas da lista (RD Station, EBANX, Stone, Wellhub, VTEX, Zup Innovation e QuintoAndar), pela Job Board API pública, só com GET na lista de vagas de cada quadro. O radar lê só essas APIs e o feed, nunca a página da vaga. A lista de quadros fica em `packages/contratos/src/greenhouse.ts`; uma empresa só entra quando a lista dela marca Greenhouse e a API tem um quadro com o nome dela. Como o RSS traz só as vagas mais recentes, uma vaga do ProgramaThor que sai do feed não é marcada como encerrada. Vagas do LinkedIn, da Gupy e de outros sites entram pelos alertas por e-mail, ou pela tela **Analisar vaga**, colando o texto ou o print.

Enquanto busca, o botão mostra "Buscando..." e não aceita outro clique. No fim, um aviso curto no canto da tela diz o resultado, como "12 vagas novas de 3 fontes", e **Ver detalhes** abre o resumo por fonte (as fontes com problema primeiro), com um link para a tela **Sistema**. A fila, o Top 10 e as outras telas abertas se atualizam sozinhos. Se a última busca teve falha ou aviso, uma linha embaixo do botão lembra isso, com o mesmo **Ver detalhes**.

A tela inicial é o **Top 10 de hoje**: as vagas de nota 60 ou mais que você ainda não viu, de todas as fontes, com no máximo uma por empresa e quatro por fonte. A lista é escolhida na primeira abertura do dia e fica igual até a meia-noite. Se você descartar uma, ou marcar como **Vaga encerrada**, a próxima entra no lugar.

A fila e o Top 10 mostram as vagas dos últimos 30 dias; o filtro **Idade da vaga** tem "Todas as datas". A coleta grava vagas de até 90 dias, para "Todas as datas" ter o que mostrar.

Na fila, o botão **Filtrar** abre o painel com todos os filtros: fonte, nível, modelo, local (país), pleno possível, idade da vaga e nota mínima. Cada filtro ligado aparece como etiqueta no alto, com um X para tirá-lo, e **Limpar filtros** tira todos. Os filtros ficam no endereço da página: trocar de aba (Para decidir, Puladas, Descartadas, Encerradas), recarregar e voltar não os perdem, e o endereço pode ser guardado como favorito. O navegador também guarda os últimos filtros: ao abrir a fila de novo sem filtro no endereço, eles voltam.

Quando souber que uma vaga fechou, clique em **Vaga encerrada** no cartão do Top 10, na fila ou no detalhe. Ela sai na hora, com Desfazer, e vai para a aba **Encerradas** da fila, onde **Reabrir** devolve. A coleta não traz de volta uma vaga que você encerrou. Se a vaga já tem candidatura autorizada ou enviada, a candidatura fica como **Encerrada**, com o registro na linha do tempo; em entrevista ou oferta, nada muda sozinho.

### Buscas rápidas e LinkedIn

No fim do **Top 10**, a seção **Buscas rápidas** tem botões que abrem, numa aba nova do seu navegador, buscas prontas: vagas júnior do LinkedIn das últimas 24 horas no Brasil (React, Node, TypeScript, full stack), posts do LinkedIn das últimas 24 horas com "vaga júnior" e a tecnologia, Gupy e Indeed, e duas buscas de Curitiba dos últimos 7 dias: LinkedIn com local Curitiba e filtro de híbrido e presencial, e Indeed com local Curitiba e arredores (o Indeed não tem filtro público estável de híbrido, mas o local já deixa de fora as remotas de outros lugares). O radar só monta o endereço: nunca entra, lê ou raspa o LinkedIn, e não faz login em nada. O que você achar, cole em **Analisar vaga**. Os botões e os termos mudam no fim da tela **Perfil**; "Voltar às buscas padrão" desfaz.

**Curitiba e região**: na tela **Perfil**, o campo **Cidades de interesse para híbrido e presencial** começa com Curitiba, Canoinhas, Três Barras, Mafra, Porto União e União da Vitória. Uma vaga híbrida ou presencial numa dessas cidades ganha +9 na nota, com o motivo escrito, como "Híbrido em Curitiba, cidade de interesse" (o mesmo bônus do remoto que aceita o Brasil, então a nota máxima não muda). Presencial em outra cidade, vaga sem modelo e remota não mudam. É diferente de **Cidades em que você trabalharia sem se mudar**, que só tira o aviso "Exige mudança". Para receber por e-mail as vagas de Curitiba: no LinkedIn, busque "desenvolvedor júnior" com local **Curitiba, Paraná, Brasil**, filtre **Tipo de local → Presencial e Híbrido** e ligue **Criar alerta**; na Gupy, busque "desenvolvedor" no [portal](https://portal.gupy.io), filtre a cidade Curitiba e os modelos presencial e híbrido e preencha o e-mail das recomendações. Os dois chegam pelo leitor de alertas do Gmail.

Os **alertas de vaga do LinkedIn** por e-mail são lidos com os outros alertas do Gmail (remetentes `jobalerts-noreply@linkedin.com` e `jobs-noreply@linkedin.com`): cada vaga do alerta entra na fila com nota parcial e fonte "linkedin", e o link vai sem o rastreio. Para criar os alertas, no LinkedIn, em **Vagas**, busque cada termo com local **Brasil**: "desenvolvedor júnior", "react júnior", "node júnior" e "full stack júnior". Em cada busca, se quiser, filtre **Nível de experiência → Assistente e Júnior** e ligue **Criar alerta** (ou "Definir alerta") no alto dos resultados. Depois, em **Vagas → Preferências → Alertas de vaga** (ou no ícone de sino de cada alerta), escolha **Diariamente** e **E-mail e notificação**. O e-mail vai para o endereço principal da conta do LinkedIn: se não for o do radar, adicione o do radar em **Configurações → Acesso → Endereços de e-mail** e marque-o como principal, ou crie no Gmail principal um encaminhamento automático com filtro `from:jobalerts-noreply@linkedin.com`. O encaminhamento automático do iCloud também serve: ele mantém o LinkedIn como remetente, e a busca continua pegando só os alertas.

### Alertas por e-mail (Gmail)

O radar lê, só com permissão de leitura (`gmail.readonly`), os alertas de vaga que chegam numa conta Gmail sua, junto com "Buscar vagas novas" e com a coleta automática. Sem o Gmail conectado, a coleta simplesmente pula essa parte. O cartão **Alertas do Gmail**, na tela **Sistema**, mostra o que falta.

Para conectar (uma vez em cada computador):

1. No [Google Cloud Console](https://console.cloud.google.com/), crie um projeto (por exemplo "Radar de Vagas").
2. Em **APIs e serviços → Biblioteca**, procure **Gmail API** e clique em **Ativar**.
3. Em **APIs e serviços → Tela de permissão OAuth** (ou **Google Auth Platform**), escolha **Externo**, preencha o nome do app e o seu e-mail, e em **Usuários de teste** adicione a conta que recebe os alertas. Em **Acesso a dados** (escopos), deixe só `.../auth/gmail.readonly`.
4. Em **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**, escolha **App para computador**, crie e clique em **Baixar JSON**. Salve o arquivo como `dados/gmail-credencial.json`, na pasta do radar. Ele não entra no Git nem no pacote da sincronização.
5. No `.env`, preencha `GMAIL_CONTA=` com a conta que recebe os alertas e reinicie o radar.
6. Na tela **Sistema**, clique em **Conectar Gmail**, entre com essa conta e aceite só a leitura. Se aparecer "o Google não verificou este app", clique em **Avançado → Acessar** (o app é seu, em modo de teste).

Para conferir: clique em "Buscar vagas novas" na Fila e depois em **Ver detalhes** no aviso. A linha "Alertas por e-mail" mostra quantos e-mails foram lidos e de quais sites.

Os **alertas de vaga da Gupy** por e-mail (remetente do domínio `gupy.io`) também são lidos: cada vaga com link `empresa.gupy.io/jobs/...` entra na fila com nota parcial e fonte "gupy", sem o rastreio do link. O leitor foi escrito sem um e-mail real, porque o radar não acessa a Gupy; se o formato for outro, o e-mail aparece como "não reconhecido" e nada é inventado. Para assinar, abra [portal.gupy.io](https://portal.gupy.io) no navegador, busque o cargo (por exemplo "desenvolvedor júnior"), aplique os filtros, como o local ou "Remoto", e preencha o campo de e-mail para receber as recomendações de vagas que aparece depois da busca, com o e-mail que o radar lê. Repita com "react", "node" e "full stack". Segundo a Gupy, as recomendações chegam a cada duas semanas.

### Grupos do Telegram

O radar lê, com a sua conta, os grupos de vagas que você escolher, junto com "Buscar vagas novas" e com a coleta automática. Ele só lê: nunca envia, responde, entra nem sai de grupo, e não marca mensagens como lidas. Cada mensagem que parece vaga entra na fila com nota parcial e fonte "Telegram · nome do grupo"; o resto é ignorado. Mensagens que pedem contato no privado, fotos, Pix, taxa ou dados pessoais ganham o alerta de golpe.

Para conectar, siga os passos do cartão **Grupos do Telegram** na tela **Sistema**: crie o api_id e o api_hash em [my.telegram.org](https://my.telegram.org), rode `npm run telegram:entrar` e digite o código que chega no app. As chaves e a sessão ficam em `dados/telegram`. Depois, clique em "Atualizar lista" e marque os grupos. Os nomes em `TELEGRAM_GRUPOS_INICIAIS` no `.env` já vêm marcados na primeira vez. Na primeira leitura, cada grupo volta 30 dias, o mesmo período da fila; depois, só as mensagens novas. Ao lado de cada grupo marcado aparecem quantas mensagens ele teve nos últimos 30 dias e a data da última, com o selo "Parado" quando não teve nenhuma: é o sinal para desmarcar. O botão **Reler últimos 30 dias** lê o grupo de novo na hora, útil depois de uma mudança nas regras; o que já estava no radar não se repete.

Viram vaga as mensagens com uma palavra de cargo e dois sinais de anúncio (requisitos, salário, modelo de trabalho, "candidate-se"...), ou com uma palavra de cargo e um link de vaga (Gupy, LinkedIn Jobs, Lever, um endereço com `/jobs` ou `/vagas`...). Mensagens encaminhadas valem como as outras. Imagens sem legenda ainda não são lidas.

A sessão do Telegram dá acesso total à sua conta. Ela fica só em `dados/telegram`, nunca no Git, e não deve ir para backup, nuvem nem para outro computador: em cada computador, rode `npm run telegram:entrar`. **Desconectar Telegram**, na tela Sistema, encerra a sessão no Telegram e apaga o arquivo.

### Analisar vaga

Na tela **Analisar vaga**, cole o texto de uma ou mais vagas, ou um print (Ctrl+V, arrastar ou "Escolher imagem"). O print é lido no seu computador, com o Tesseract em português e inglês, e o texto aparece no campo para você corrigir antes de analisar; a imagem não é guardada. Cada vaga aparece com título, empresa, local, nível, link e "Combina X% com você", com os motivos, os avisos e o alerta de golpe. **Salvar na fila** guarda a vaga com a fonte "Analisada à mão", **Já me candidatei** guarda e registra a candidatura, e **Descartar** não salva nada. Se a vaga já está no radar, ela ganha só mais uma origem. O link é opcional: sem ele, a vaga aparece "Sem link", e o detalhe da vaga tem um campo para colar o link depois.

Se uma fonte falhar, as outras continuam, e a tela mostra qual falhou. Se uma coleta trouxer menos da metade das vagas da anterior, nenhuma vaga é marcada como encerrada, e a tela avisa "Coleta suspeita".

### Perfil e nota

A nota compara a vaga com o seu perfil, preenchido na tela **Perfil**. Ele fica só no banco local. Os currículos enviados ali são copiados para `dados/curriculos/`, que não entra no Git.

**Pleno possível**: a vaga de pleno em que dá para passar ganha -5 em vez do desconto do pleno comum (-13), com o motivo na nota, como "Pleno possível: pede 1 a 2 anos e a stack bate (React)". Entra quando a vaga pede até 2 anos de experiência (ou não diz), não exige liderança, arquitetura nem inglês avançado ou fluente (como diferencial pode), e a tecnologia central é um dos focos do seu perfil, ou o anúncio diz "pleno júnior", "júnior/pleno" ou "aceitamos júnior com experiência". A vaga ganha a etiqueta **Pleno possível** na fila, no detalhe e no Top 10; a fila tem o filtro **Pleno possível**; o Top 10 leva no máximo 3 por dia.

Os pesos ficam em `apps/api/src/dominio/pesos.ts`. As notas são recalculadas quando a API reinicia, depois de cada coleta e ao salvar o perfil.

### Respostas

Abra uma vaga pela fila para ver a descrição, o currículo sugerido e as respostas, em português ou inglês. Elas usam só o que está no perfil. O que você editar vale só para aquela vaga.

### Candidaturas

No fim das respostas, escolha o currículo e clique em **Autorizar e abrir** (também no cartão do Top 10). Nada é enviado: o radar guarda as cópias, abre o site da vaga em outra aba e mostra a página da candidatura, com um botão para copiar cada resposta. A candidatura fica em **Falta enviar**, listada no topo do Top 10, até você clicar em **Enviei**. Para vagas por e-mail, **Abrir e-mail** abre o seu programa de e-mail com destinatário, assunto e texto prontos; você anexa o currículo e envia.

Cada mudança de status entra na linha do tempo com a data. Quando uma candidatura enviada, respondida, em teste ou em entrevista passa 7 dias sem novidade, a lista avisa que é hora de cobrar. Registrar a cobrança recomeça a contagem.

Recusadas e encerradas saem de Falta enviar e dos avisos de cobrança. Na tela **Candidaturas**, as ativas ficam em cima, e as recusadas e encerradas vão para **Finalizadas**, que começa recolhida.

### Quem me respondeu?

Cole a mensagem que chegou, ou só o nome da empresa. O radar compara a empresa, o domínio do e-mail, o link, o cargo e as datas com as suas candidaturas e mostra até 3, com o motivo de cada uma. Só abre as respostas sozinho quando uma se destaca. Se a mensagem pedir dinheiro, dados bancários ou foto de documento, aparece um alerta de golpe. O texto colado não é guardado.

### Empresas para acompanhar

A tela **Empresas** lista as páginas de carreiras que não entram na coleta, com quantas candidaturas você já fez em cada uma e a data da última. Ela junta duas listas:

- `empresas.json`, na raiz do projeto: a lista conferida, versionada, uma empresa por linha. A tela mostra o item e o campo se algo estiver errado.
- `dados/empresas-acompanhadas.json`: onde entram as empresas que você acompanha pelo botão **Acompanhar esta empresa**, na página de uma vaga ou de uma candidatura. Fica fora do Git, porque mostra onde você se candidatou.

O botão grava a empresa com a cidade e, se a vaga tiver link de candidatura, a página de vagas. Nomes iguais com diferença de maiúscula ou acento contam como a mesma empresa, e o botão vira "Já acompanha". Se a empresa estiver nas duas listas, a tela mostra uma vez só, com os dados de `empresas.json`.

Cada empresa tem a seção **Vagas abertas**: as vagas da empresa que já estão no radar (das fontes, dos alertas por e-mail ou de **Analisar vaga**), da mais nova para a mais antiga, até 10, com o total, e a data em que uma vaga dela foi vista pela última vez numa coleta. Entram as vagas que não foram encerradas, nem por você nem por sumirem da fonte. O nome da vaga conta mesmo com sufixo ("Mili S/A" conta como "Mili"). No `empresas.json`, dois campos opcionais ajudam:

- `"outrosNomes": ["WestRock"]`: outros nomes com que a empresa aparece nas vagas, como o nome antigo;
- `"soTecnologia": true`: para empresa de outra área, como uma indústria, a seção mostra só as vagas de tecnologia (TI, sistemas, desenvolvimento, dados, suporte de TI), pelo título e pela descrição.

**Mili** (Três Barras e Canoinhas, SC) e **Smurfit Westrock** (antiga WestRock, Três Barras, SC) estão na lista, com `soTecnologia`. As duas publicam as vagas na Gupy, que não tem RSS nem API pública e não pode ser lida por programa, então o radar não as busca sozinho. As vagas delas entram pelos alertas da Gupy por e-mail: no [portal da Gupy](https://portal.gupy.io), busque "Mili" e "Westrock" (ou "TI" com o local Três Barras ou Canoinhas) e ative o aviso por e-mail das vagas, com o e-mail que o radar lê.

**Me avisar**: cada empresa tem o botão **Me avisar**. Ligado, uma vaga nova de tecnologia da empresa (que entrou no radar nos últimos 7 dias) ganha a etiqueta **Nova** na tela **Empresas** e aparece no quadro "Vagas novas nas empresas que você marcou", no alto das telas **Empresas** e **Top 10**. Quando ela chega com o radar aberto no navegador, o navegador mostra um aviso; clicar nele abre a vaga. Na primeira vez que você liga um "Me avisar", o navegador pede permissão; se a permissão ainda não foi dada, a tela **Empresas** mostra o botão **Permitir avisos**. As vagas que já estavam lá quando o radar começou a avisar ficam só em destaque. Mili e Smurfit Westrock começam com "Me avisar" ligado (`"meAvisar": true` no `empresas.json`); o que você escolhe no botão fica em `dados/empresas-avisos.json`, fora do Git. O radar nunca manda e-mail nem mensagem por você: o aviso é só do navegador.

### Notebook e PC

O radar roda em cada computador, com o próprio banco. Para levar os seus dados de um para o outro, use o cartão **Sincronização** da tela Sistema, ou os comandos `npm run sincronizar:exportar` e `npm run sincronizar:importar`.

- **O que vai:** o banco inteiro (perfil, vagas, candidaturas, respostas), os currículos e as empresas que você acompanha. Tudo num arquivo `.radar`, criptografado com AES-256-GCM e uma senha que você escolhe. A senha não fica guardada: sem ela, ninguém abre o pacote, nem você.
- **O que nunca vai:** a sessão do Telegram, o token e a credencial do Gmail e o `.env`. Em cada computador, conecte o Gmail e rode `npm run telegram:entrar` de novo.
- **Proteção:** o importar recusa trocar um banco que mudou desde a última exportação ou importação, e diz qual dos dois é o mais novo. Só a coleta automática não conta como mudança. Para trocar mesmo assim, marque "Descartar as mudanças deste computador". Antes de qualquer importação, o banco atual vai para um backup criptografado em `dados/backups` (os 10 mais novos ficam).
- **Aviso:** com mudanças suas sem exportar há mais de 1 dia, aparece no topo "Você tem mudanças não exportadas".
- **Com o Google Drive:** instale o Google Drive para computador nos dois computadores, crie uma pasta, como `Radar de Vagas`, e ponha o caminho dela no `.env` de cada um: `PASTA_SINCRONIZACAO=G:/Meu Drive/Radar de Vagas`. No fim do uso, exporte; ao chegar no outro computador, espere o Drive sincronizar e importe.
- **Para voltar um backup:** importe o arquivo de `dados/backups` com a mesma senha, marcando "Descartar as mudanças deste computador".

### Extensão: Preencher com o radar

Uma extensão do Chrome que preenche o formulário da vaga com os seus dados. Você confere, completa o que faltar e envia.

1. Rode `npm run build -w @radar/extensao`.
2. Em `chrome://extensions`, ligue o **Modo do desenvolvedor**, clique em **Carregar sem compactação** e escolha a pasta `apps/extensao/dist`.
3. No radar, clique em **Autorizar e abrir** numa vaga. Na página do formulário, clique no ícone do radar.

O painel lateral mostra o que foi preenchido, com borda verde na página, e o que ficou para você, com borda amarela. O currículo escolhido ao autorizar é anexado quando o campo do site aceita o formato. Para uma pergunta que o radar não sabe responder, **Salvar no meu perfil** guarda a sua resposta, e ela é preenchida sozinha nas próximas vagas; as respostas salvas ficam no Perfil, onde você edita ou apaga. Depois de enviar no site, **Enviei** no painel marca a candidatura como Enviada e guarda uma cópia do formulário, que aparece na página da candidatura. Se o link da página não bater com nenhuma candidatura em Falta enviar, o painel deixa você escolher. Se você mudou o `PORTA_API`, ajuste a porta em **Configurações**.

A extensão só age quando você clica no ícone, e só na aba aberta. Não clica em Enviar, Próximo nem Candidatar-se, não mexe em login, senha nem captcha e não troca o que você já escreveu. Só conversa com a API em `127.0.0.1`. Nunca funciona no LinkedIn. Na Gupy, funciona com as mesmas regras, e dá para desligar em **Configurações** da extensão ("Preencher também na Gupy"); desligada, a extensão não preenche nada lá.

## Opcional

Partes que vêm desligadas e só funcionam se você ligar no `.env`. Sem elas, o radar funciona igual.

### Vagas do Discord

Desligado por padrão: o radar não fala com o Discord, a coleta não o chama e o cartão não aparece na tela **Sistema**. Ligado, o radar lê um ou mais canais de vagas de um servidor seu no Discord, como os canais em que o bot [Vaguinhas](https://vaguinhas-1.vercel.app/) posta as vagas júnior e pleno. A leitura é feita por um **bot seu**, nunca pela sua conta pessoal, e o bot só lê: nunca envia, apaga, edita, reage nem entra em servidor. Na primeira vez, volta 7 dias; depois, lê as mensagens novas junto com "Buscar vagas novas" e com a coleta automática. O link da vaga é a chave: a mesma vaga postada de novo não repete. Cada canal vira uma fonte própria, "Discord · nome do canal". Na tela **Sistema**, o cartão **Vagas do Discord** mostra cada canal com as mensagens dos últimos 30 dias, a última leitura e as vagas encontradas, e o botão **Reler últimos 30 dias** relê todos. Um canal com erro não impede a leitura dos outros: o problema aparece como aviso na coleta.

Para configurar (os cliques são seus, uma vez só):

1. **Ligar.** No `.env`, troque `DISCORD_LIGADO=nao` por `DISCORD_LIGADO=sim`.
2. **Servidor e Vaguinhas.** No Discord, crie um servidor seu (o "+" na barra da esquerda → Criar o meu) e um canal de texto, por exemplo `#vagas-junior`. No site do Vaguinhas, clique em **Adicionar ao Discord**, escolha o servidor e autorize. No canal, digite `/junior #vagas-junior`.
3. **Criar o bot.** Abra o [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → nome "Radar de Vagas" → aceite os termos → **Create**.
4. **Instalação.** No menu **Installation**, em **Installation Contexts**, deixe só **Guild Install**; em **Install Link**, escolha **None** e salve.
5. **Bot.** No menu **Bot**: desligue **Public Bot** (assim só você pode adicioná-lo); em **Privileged Gateway Intents**, ligue só **Message Content Intent** (as mensagens do Vaguinhas chegam vazias sem ele) e deixe Presence e Server Members desligados; clique em **Save Changes**. Depois, **Reset Token** → **Copy**. O token é uma senha: cole só no `.env`, em `DISCORD_TOKEN=`, e não mande para ninguém.
6. **Convidar com o mínimo.** No menu **OAuth2** → **OAuth2 URL Generator**, marque só o escopo **bot** e, em **Bot Permissions**, só **View Channels** e **Read Message History**. Copie o link gerado (ele termina em `permissions=66560`), abra no navegador, escolha o seu servidor e autorize.
7. **Id do canal.** No Discord, em Configurações do usuário → **Avançado**, ligue o **Modo desenvolvedor**. Clique com o botão direito no canal `#vagas-junior` → **Copiar ID do canal** e cole no `.env`, em `DISCORD_CANAL=`.
8. Feche e abra o radar. Na tela **Sistema**, no cartão **Vagas do Discord**, clique em **Reler últimos 30 dias**.

**Outro canal** (por exemplo, `#pleno`): crie o canal no seu servidor, digite `/pleno #pleno` nele para o Vaguinhas postar ali, copie o id (botão direito → **Copiar ID do canal**) e acrescente ao `.env` depois de uma vírgula: `DISCORD_CANAL=1585489566280843304,1234567890123456789`. Reinicie o radar. O bot já enxerga os canais novos do servidor, a não ser que você tire dele a permissão no canal. Um item que não seja número (como `ID_DO_PLENO`) fica de fora, e o cartão avisa.

Se o cartão avisar que as mensagens chegaram vazias, falta o Message Content Intent (passo 5). Se disser que o bot não tem acesso, confira, nas permissões do canal, se o cargo do bot tem "Ver canal" e "Ler histórico de mensagens". Para trocar o token, use **Reset Token** de novo e atualize o `.env`: o antigo para de funcionar na hora.

## Demonstração pública

A demonstração é o mesmo site, gerado com `npm run build:demo`. No lugar da API, um servidor na memória da página responde as mesmas rotas, com as mesmas regras de nota, leitura de vagas, Top 10 e "Quem me respondeu?". Os dados vêm de `apps/web/src/demo/fotografia.json`, uma foto tirada da API rodando no banco do `npm run demo`. O script da foto se recusa a rodar se o perfil não for o da Juliane Demo ou se aparecer um link fora dos domínios fictícios. A tela Empresas usa uma lista fictícia, `apps/api/demo/empresas.json`.

Para atualizar a foto: crie um banco vazio (como `radar_demo`), rode `npm run demo` com `DATABASE_URL` apontando para ele e `PASTA_DADOS` para uma pasta temporária, suba a API com `EMPRESAS_CURADAS=apps/api/demo/empresas.json`, numa porta que não seja a 3333, e rode `npm run demo:fotografar -w @radar/api -- http://127.0.0.1:PORTA`.

Antes de publicar, rode `npm run build:demo` e `npm run demo:conferir`. A publicação na Vercel usa o `vercel.json` da raiz.

## Segurança e privacidade

- A API ouve só em `127.0.0.1` e recusa pedidos vindos de outros sites ou de outros endereços, o que barra DNS rebinding. A única extensão aceita é a do radar, pelo ID fixo.
- Perfil, currículos e candidaturas ficam no banco e na pasta `dados/` do seu computador. Nada disso entra no Git.
- Toda entrada é validada com Zod. Descrições de vaga viram texto puro no servidor, e só links `http` e `https` são aceitos.
- Não há raspagem de sites nem login automático: as fontes são APIs públicas do GitHub e do Greenhouse, o RSS público do ProgramaThor, os alertas do Gmail, a API oficial do Telegram, só para leitura, com o login feito por você no terminal, e, se você ligar, a API do Discord, com um bot seu que só lê um canal. O LinkedIn nunca é acessado por programa: as Buscas rápidas só abrem links no seu navegador.
- O token do bot do Discord fica só no `.env`, que não entra no Git nem no pacote da sincronização, e nunca aparece na tela nem no log.
- O OCR dos prints roda no seu computador, com os idiomas instalados pelo npm. Nada é enviado para fora, e a imagem não é guardada.
- O pacote da sincronização é criptografado com AES-256-GCM, com a chave tirada da senha pelo scrypt. A sessão do Telegram, os tokens do Gmail e o `.env` nunca entram nele.
- Para demonstração e testes, `PASTA_DADOS` aponta para outra pasta, e o radar não lê seus tokens nem sua sessão do Telegram.

## Estrutura

```
apps/api         API em Express. dominio/ tem as regras puras (nota, respostas, localizador), sem banco nem HTTP
apps/web         Site em React. componentes/ui/ tem o design system; os tokens ficam em estilos/tokens.css
apps/extensao    Extensão do Chrome. reconhecer.ts tem a regra pura dos campos; paginas-de-teste/ imita formulários
packages/contratos  Esquemas Zod usados pela API e pelo site
docs/DECISOES.md    Cada escolha técnica, a alternativa e o motivo
```

As escolhas técnicas estão em [docs/DECISOES.md](docs/DECISOES.md).
