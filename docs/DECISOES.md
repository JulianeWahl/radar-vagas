# Decisões técnicas

## Plano (Fase 0)

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Candidatura guarda cópia da vaga e das respostas em JSON | Apontar para a vaga, ou tabelas espelho | É um registro histórico: não pode mudar quando a vaga ou o perfil mudam. É lida inteira. |
| Coleta por botão | Agendador | Mais simples e respeita os limites das fontes. |
| Vaga única por fonte e id externo, com restrição no banco | Consultar antes de gravar | A restrição vale mesmo com duas coletas ao mesmo tempo. |

## Fase 1: base

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Node 24 | Node 22 | Já estava instalado e é aceito por todas as ferramentas. Lê o `.env` sem biblioteca. |
| TypeScript 6.0.3 | TypeScript 7 | O `typescript-eslint` 8.76 só aceita versões abaixo da 6.1. |
| Prisma 7.10.1 | Prisma 8 | A versão 8 ainda é release candidate. |
| `@prisma/adapter-pg` | Nenhuma | O Prisma 7 exige um adaptador para conectar ao banco. |
| `tsx` roda a API, sem compilar | `tsc` e `node dist` | O projeto roda só na máquina da usuária. Se houver deploy, revisar. |
| `node --watch --import tsx` | `tsx watch` | No Windows, dentro do `concurrently`, o `tsx watch` trava sem erro: ele lê a entrada padrão, que chega como pipe. |
| `packages/contratos` exporta TypeScript direto | Compilar o pacote | Uma etapa a menos; `tsx` e Vite leem TypeScript. |
| Validar `Host` e `Origin` | Só ouvir em `127.0.0.1` | O navegador da própria usuária também alcança a API local. |
| Proxy do Vite para a API | CORS | O site e a API ficam na mesma origem, sem liberar outras. |
| `/saude` responde 503 com o banco fora | Sempre 200 | O status HTTP já diz que algo está errado. |
| Testes da API com `node:http` | Supertest | Evita uma biblioteca. O `fetch` não permite trocar o cabeçalho `Host`. |

### Pendência conhecida

`npm audit` aponta 3 alertas altos com a mesma origem: `effect`, usado pela linha de comando do Prisma ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)). É uma expressão regular lenta com entrada maliciosa. O pacote lê só a configuração local, não dados de vagas. A correção sugerida volta para o Prisma 6, então fica para quando sair uma versão 7 corrigida.

## Fase 2A: coleta do GitHub e "Adicionar vaga"

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Pedir a descrição em HTML ao GitHub | Biblioteca de Markdown | O GitHub já converte, e o `html-to-text` serve também para as próximas fontes. |
| `fonte` é texto no banco | Enum | Uma fonte nova não exige migração. |
| Restrição única mais `upsert` só com campos do anúncio | Apagar e gravar de novo | A restrição impede repetição; deixar `situacao` fora do `update` preserva o que foi pulado. |
| `niveis` é uma lista | Um nível só | Há anúncios "Júnior/Pleno". |
| Empresa, local e modelo ficam vazios na dúvida | Adivinhar | "Cargo - Empresa" é ambíguo: o traço também separa partes do cargo. |
| Texto colado é limpo, mas não passa pelo conversor de HTML | Converter também | Já é texto. Converter apagaria trechos como `List<String>`. O React mostra tudo como texto. |
| Link normalizado é o id da vaga colada | Link original | O mesmo anúncio chega com parâmetros de rastreio diferentes. |
| Só aceitar JSON (415 para o resto) | Aceitar formulários | Um formulário de outro site não consegue enviar sem a permissão do navegador. |
| Testes de gravação em um PostgreSQL separado | Simular o banco | Só o banco real prova a restrição única. |
| Amostras com vagas reais, sem autor e com contatos trocados | Resposta completa | O repositório pode virar público. Trocadas por fictícias na Fase 2B. |

Os campos de país, idioma e "aceita Brasil" entram quando a nota precisar deles (Fase 3).

## Fase 3: nota

A Fase 2B ficou para depois da Fase 4, a pedido da usuária.

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Regras e pesos escritos à mão | Modelo de IA | Cada ponto tem um motivo legível, e o resultado é sempre o mesmo. |
| A nota é a soma dos motivos mais um ponto de partida, limitada de 0 a 100 | Média ponderada | Dá para conferir a conta olhando os motivos. |
| Nota gravada no banco e recalculada quando algo muda | Calcular a cada consulta | A fila ordena e filtra no próprio banco. |
| Vaga descartada fica no banco com o motivo e sem nota | Não gravar | Permite contar e achar erro do filtro. |
| Vaga colada nunca é descartada | Mesma regra para todas | A usuária já escolheu olhar aquela vaga. |
| Com vários níveis, vale o mais baixo | Somar todos | "Júnior/Pleno" aceita júnior. |
| Visto e idioma lidos por frase | Procurar palavras no texto todo | "Visa sponsorship is not available" contém as mesmas palavras de uma oferta. |
| CTO, head, diretor, founding e cofundador também são descartados | Só a lista original | São cargos do mesmo tipo de gerente e lead. |
| Perfil importado de `dados/perfil.json` | Esperar a tela da Fase 5 | A nota já precisa do perfil. A pasta está fora do Git. |
| Experiência não informada não tira pontos | Estimar | O sistema nunca inventa dados da usuária. |

As tabelas com os usos de cada habilidade entram na Fase 5, quando as respostas precisarem delas.

### Ajustes depois de conferir as 43 vagas

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Habilidades em três grupos: principal, complementar e básica | Principal ou não | Vaga centrada em Java não deve valer tanto quanto uma centrada em React. |
| `foco` marca as tecnologias com que a usuária quer trabalhar | Lista fixa no código | É preferência pessoal, então fica no perfil. |
| O centro da vaga vem do título, depois das etiquetas, depois da tecnologia mais citada | Tudo que aparece no texto | Quase todo anúncio cita muitas tecnologias. |
| Avisos separados dos motivos | Motivos com zero ponto | Mudança, vaga afirmativa e curso em andamento pedem uma decisão da usuária, não pontos. |
| Salário é o trecho copiado do anúncio | Converter para número | Moeda, período e faixa variam. Converter seria adivinhar. |
| Sem local, um anúncio em português conta como Brasil | Deixar vazio | Vale para as fontes atuais. Revisar se entrar uma fonte de Portugal. |

## Fase 4: fila e edição de vaga colada

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Filtros no endereço da página | Estado do React | Recarregar, voltar e salvar o link mantêm a busca. |
| Filtrar, ordenar e paginar no banco | Trazer tudo e filtrar no navegador | Continua rápido com muitas vagas. |
| A lista não traz a descrição | Mandar a vaga inteira | A fila não mostra a descrição, e ela é o campo mais pesado. |
| Pular confere a situação no próprio `UPDATE` | Ler e depois gravar | Dois cliques seguidos não passam os dois. |
| Só vaga colada pode ser editada | Editar qualquer uma | A próxima coleta desfaria a edição de uma vaga coletada. |
| O foco vai para o resumo depois de pular ou trocar de página | Deixar onde estava | O cartão some da tela, e quem usa teclado ficaria perdido. |
| O ponto de partida aparece entre os motivos | Só na documentação | A soma dos motivos precisa bater com a nota. |

## Fase 2B: novas fontes

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Não usar a Adzuna | Integrar com chave no `.env` | Em 21/12/2026 a usuária viu que o plano gratuito libera só 25 consultas de teste e depois exige cartão. Além disso, a API devolve só um trecho da descrição. |
| `velrino/jobs` lido só pelas etiquetas de engenharia, Brasil e nível inicial | Ler as mais de 2 mil vagas | Quase todas são de outras áreas ou níveis. |
| Ler apenas o GitHub, nunca o site da vaga | Buscar a descrição completa | O sistema não acessa Gupy nem LinkedIn. A usuária abre o link e se candidata. |
| Vaga resumida tem "Nota parcial" e um aviso | Tirar pontos | O resumo pode omitir inglês e anos de experiência, mas não diz que são exigidos. |
| Fonte que responde sem nenhuma vaga reconhecível conta como falha | Aceitar a lista vazia | Etiquetas renomeadas pareceriam "todas as vagas encerraram". |
| A última falha de cada fonte fica na tela | Mostrar só depois do clique | A usuária precisa saber que as vagas daquela fonte podem estar velhas. |
| Possível repetida: mesmo link de candidatura, ou mesma empresa e mesmo título | Comparar textos parecidos | É simples de explicar. As duas continuam na lista, porque a regra pode errar. |
| Comparar só o link que parece de vaga | Comparar todos os links | Vagas diferentes dividem a página da empresa e formulários gerais. |
| Possivelmente encerrada: sumiu de uma busca completa e sem erro | Apagar a vaga | Uma falha da fonte não pode apagar nada. Se a vaga voltar, a marca sai. |
| Encerradas ficam no fim da fila | Manter pela nota | Não devem ocupar o topo nem representar a empresa. |
| Agrupar por empresa no servidor, com `distinct` | Agrupar no navegador | As páginas contam empresas, então um grupo grande não ocupa uma página inteira. |
| Programa de estágio ou trainee fica se a descrição cita tecnologia | Olhar só o título | "Programa Trainee" não diz a área. |
| Amostras dos testes são fictícias | Vagas reais sem contatos | O repositório não deve republicar vagas de outros. |

Remotive e Arbeitnow saíram do plano por enquanto, por decisão da usuária: trouxeram quase nada de nível inicial. A Jobicy não entrou: em 21/12/2026 tinha 2 vagas de nível inicial para a América Latina, nenhuma de front-end, back-end ou full stack.

### Limite conhecido

"Possivelmente encerrada" só percebe quando o anúncio sai do repositório. No `velrino/jobs`, há anúncios abertos de vagas que já fecharam no site da empresa.

### Antes de tornar o repositório público

Os commits antigos ainda têm as amostras com vagas reais. É preciso reescrever o histórico ou publicar uma cópia sem ele.

## Fase 5: perfil, respostas e detalhe

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Analista de Sistemas júnior só entra se o anúncio cita uma linguagem de programação | Aceitar ou descartar todos | O cargo às vezes é de suporte ou infraestrutura. |
| Gerar a resposta a cada leitura e guardar só o que foi editado | Gravar todos os rascunhos | Completar o perfil atualiza todas as vagas, e a edição nunca é apagada. |
| Resposta sem dado fica em branco e diz o que falta | Texto genérico | O sistema não inventa. |
| Textos em português e inglês escritos pela usuária | Traduzir | Traduzir sem IA nem serviço externo daria erro, e o texto sai com o nome dela. |
| Uma experiência lista as habilidades usadas (muitos para muitos) | Tabela de usos por habilidade, como no plano | A mesma experiência usa várias tecnologias, e a descrição seria repetida em cada uma. |
| Tipo "projeto independente" separado de emprego e de projeto pessoal | Só os três tipos do plano | Um sistema feito para um cliente não é emprego nem projeto pessoal. |
| Mostrar as datas e nunca a duração | Calcular meses por tecnologia | Uma tecnologia pode não ter sido usada no período todo. |
| Com várias tecnologias, "usei uma ou mais delas em" | "Usei em" | A frase curta diria que todas foram usadas em todos os lugares. |
| Em vaga resumida, o idioma vem do título | Ler a descrição | O `velrino/jobs` resume em inglês até as vagas brasileiras. Dá para trocar na tela. |
| Salvar a resposta ao sair do campo | Um botão para cada resposta | São até 21 por vaga. A aba avisa antes de fechar com texto não salvo. |
| Currículo enviado como corpo da requisição | Formulário com `multer` | Dispensa uma biblioteca, e outro site não consegue enviar esse tipo sem permissão do navegador. |
| Formato lido nos primeiros bytes e nome gerado pelo sistema | Confiar na extensão e no nome enviado | Os dois podem mentir, e um nome como `../../.env` sairia da pasta. |
| `createBrowserRouter` | `BrowserRouter` | Só ele permite avisar antes de sair do perfil com mudanças. |
| Remover `npm run perfil` | Manter a importação de `dados/perfil.json` | Era provisória. Agora apagaria o que foi preenchido na tela. |

O botão "Autorizar" entra na Fase 6, junto com a cópia da vaga e das respostas.

### Ajustes depois da Fase 5: idade das vagas

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| A fila mostra 90 dias por padrão, e "Mostrar todas" tira o filtro | Apagar as antigas | Nada se perde, e a usuária decide quando olhar. |
| A data é a publicação ou, sem ela, a entrada no radar | Esconder vaga sem data | O campo `data` já guardava isso desde a Fase 2B. |
| Vaga colada não some e não ganha nem perde pontos pela idade | Tratar como as outras | A data dela é o dia em que foi colada, não a publicação. |
| Recalcular as notas a cada hora | Calcular a idade em cada consulta | A nota fica no banco para ordenar a fila. Só as vagas que mudaram são regravadas. |
| As abas contam só as vagas do filtro de data | Contar todas | O número da aba bate com o que aparece. |
| Fonte que responde sem nenhuma vaga não encerra nada, em todas as fontes | Só no velrino | Uma resposta vazia parece mais uma falha do que o fim de todas as vagas. |

### Ajustes antes da Fase 6

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Anúncio em idioma que não é português nem inglês: −20, com o motivo "Anúncio em [idioma]" | Descartar | A vaga continua visível, mas cai na fila. Quem tem o idioma em nível avançado não perde pontos. |
| Detectar o idioma contando palavras que só existem nele, sem biblioteca | Biblioteca de detecção | Sete idiomas bastam, e a regra cabe em uma tabela que dá para explicar. Abaixo de 5 palavras, o texto é curto demais e nada muda. |
| Português contra inglês continua decidido por "de", "para", "com" | Usar só as palavras exclusivas | Anúncios curtos em português ficavam sem idioma. |
| Anúncio em alemão que já pede alemão avançado perde pontos uma vez só | Somar as duas regras | É o mesmo motivo contado duas vezes. |
| Resumo do velrino não conta para o idioma | Contar | O velrino resume em inglês até vaga escrita em outro idioma. |
| `empresas.json` na raiz, lido a cada pedido e validado com Zod | Tabela no banco | Ela edita no editor e a mudança vale sem reiniciar. Um erro no arquivo diz o item e o campo. |
| Links das empresas na ordem do arquivo | Ordenar por nome | A ordem do arquivo é a que ela escolheu. |

## Fase 6: candidaturas

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Cópia da vaga e das respostas em colunas JSON, validadas com Zod ao ler | Tabelas para cada campo copiado | A cópia nunca é consultada por partes, só exibida. O Zod avisa se um dado antigo ficou diferente. |
| Autorizar em uma transação, com `UPDATE ... WHERE situacao = 'nova'` e `vagaId` único | Conferir antes e gravar depois | Dois cliques ao mesmo tempo criam uma candidatura só. O índice único é a segunda trava. |
| O currículo usado fica preso por chave estrangeira (`Restrict`) | Apagar e guardar só o nome | O registro precisa do arquivo enviado. Apagar devolve 409 com o motivo. |
| A cópia das respostas não muda, nem antes de enviar | Deixar editar até marcar como enviada | É o registro do que foi autorizado. O que mudar no formulário da empresa vai nas anotações. |
| `ultimoEventoEm` guardado na candidatura | Calcular o máximo da linha do tempo a cada consulta | O filtro "precisa de cobrança" vira uma consulta simples, com índice. É atualizado na mesma transação do evento. |
| A data de um registro não pode ser futura nem anterior ao último registro | Aceitar qualquer data | A linha do tempo segue a ordem em que o status mudou. Um dia passado vale ao meio-dia; no mesmo dia do último registro, fica depois dele. |
| Mudança de status condicionada ao status atual | Gravar sem conferir | Se a candidatura mudou em outra aba, a API devolve 409 em vez de registrar "de" errado. |
| Autorizar espera as respostas em gravação terminarem | Autorizar na hora | O clique tira o foco do campo editado, que começa a salvar. Sem esperar, a cópia poderia pegar o texto anterior. |
| Lista de candidaturas sem paginação | Paginar | São dezenas, não milhares. Fica simples até precisar. |

### Ajuste depois da Fase 6: coleta suspeita

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Coleta com menos da metade das vagas da anterior não encerra nada e mostra "Coleta suspeita" | Encerrar normalmente | Uma queda brusca parece falha da fonte, não 45 vagas fechando no mesmo dia. |
| Comparar com a última coleta bem-sucedida, mesmo se ela foi suspeita | Comparar com a última coleta "normal" | A próxima coleta confirma sozinha: se a queda continuar, ela não é mais menos da metade da anterior, e encerra. |
| Guardar `recebidas` na tabela de coletas | Contar as vagas da fonte no banco | O banco tem vagas antigas e encerradas; o que importa é quanto a fonte devolveu da última vez. |

## Fase 7: quem me respondeu?

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Localizador como função pura em `dominio/localizador.ts`, com pontos por motivo | Busca de texto no banco | Dá para testar sem banco e explicar cada resultado: o motivo aparece na tela. |
| Pesos: link 60, empresa 50, domínio 50, parte da empresa 30, cargo 25, data 15, parte do cargo 10 | Um peso só | Link e domínio do e-mail quase não erram; o cargo se repete entre empresas. |
| "Clara" só com 50 pontos ou mais e 30 de distância da segunda | Mostrar sempre a primeira aberta | Regra do projeto: nunca escolher sozinho na dúvida. O cargo sozinho nunca chega a 50. |
| Comparar com a cópia guardada ao autorizar | Comparar com a vaga atual | A empresa responde sobre o que você enviou, mesmo que a vaga tenha mudado depois. |
| E-mail de Gmail, Outlook ou do sistema de recrutamento não conta como domínio | Contar todos | "@gmail.com" ou "@gupy.io" não dizem qual é a empresa. De "acme.gupy.io", vale o "acme". |
| Nome digitado: igual vale a empresa; só o começo vale parte dela | Achar o nome em qualquer lugar | "Acme Pagamentos" não deve casar com "Acme Tecnologia" só por conter "Acme". |
| Alerta de golpe por expressões de pedido, e não por palavras soltas | Alertar em "pagamento" ou "RG" | "Salário pago dia 5" e "o RH explica a documentação" são normais. O teste confere que não alertam. |
| O texto colado não é gravado nem vai para o log, e não entra no endereço da página | Guardar o histórico de buscas | A mensagem tem dados de outras pessoas, como o nome e o e-mail da recrutadora. |

## Fase 8: portfólio

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Branch `main` criada da `fase-1-base`, com um merge `--no-ff` por fase, na ordem em que foram feitas (1, 2A, 3, 4, 2B, 5, 5B, 6, 7) | Rebase ou squash numa linha só | Cada fase fica visível como um bloco no histórico, e os commits pequenos continuam lá. |
| `npm run demo` usa os mesmos serviços da API e só roda em banco vazio | Um arquivo SQL com os dados | As candidaturas de exemplo passam pelas mesmas regras das reais, e um banco com dados de verdade nunca é misturado. |
| Portas do banco e do site configuráveis no `.env` | Portas fixas | Quem já tem PostgreSQL na 5432 ou outro site na 5173 consegue rodar sem mexer no código. |
| Telas carregadas sob demanda com o `lazy` do React Router | Um arquivo só para o site inteiro | O arquivo inicial caiu de mais de 500 kB para 348 kB; cada tela baixa só quando é aberta. |
| CI com o mesmo `docker compose` e o `.env.example` do README | Banco como `services:` do GitHub Actions | O CI testa exatamente o caminho que outra pessoa vai seguir. |
| Revisão de acessibilidade com um roteiro próprio no navegador: nomes, rótulos, títulos, contraste calculado, foco visível e rolagem lateral, nos dois temas | Biblioteca como axe-core | Seria uma dependência nova. O roteiro cobre as regras do projeto; o leitor de tela continua sendo teste manual. |
| Não aplicar `npm audit fix --force` | Aplicar | Os 4 alertas vêm da linha de comando do Prisma (mysql2 e effect), não da API. Não usamos MySQL, e a outra falha só aparece lendo o nosso próprio arquivo de configuração. O "conserto" voltaria para o Prisma 6. Revisar quando sair o Prisma 8 estável. |

## Mais empresas

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| O botão manda só o `vagaId`, e a API monta a empresa a partir da vaga | O site mandar nome, cidade e link | A API não confia no que a tela manda, e o nome segue a mesma regra nas duas telas. |
| Mesma empresa = mesmo nome sem acento, sem maiúscula e sem pontuação | Também tirar "Ltda", "S.A." | Tirar sufixos juntaria empresas diferentes. Errar para o lado de duplicar é mais fácil de corrigir à mão. |
| Página de vagas tirada do link de candidatura só para Gupy, InHire, Greenhouse, Lever e Ashby; fora deles, fica o link da vaga e "A conferir" | Adivinhar a página de carreiras | Nesses sistemas o começo do link é a página da empresa. Nos outros, não dá para saber sem abrir o site. |
| `link` passou a ser opcional | Exigir link | Sem o link a empresa ainda é útil, e a tela diz que ele falta. |
| Grava num arquivo temporário e troca de nome; uma gravação espera a outra | Escrever direto no `empresas.json` | Uma falha no meio não corrompe a lista, e dois cliques não gravam um por cima do outro. |
| Uma empresa por linha no `empresas.json` | JSON com 2 espaços | Cada empresa nova muda uma linha no Git, e o arquivo continua fácil de editar à mão. |
| Candidaturas por empresa contadas pelo nome guardado na cópia, com a data de envio (ou de autorização, se não enviou) | Pelo `vagaId` | A lista de empresas não guarda vagas; o nome é o que liga as duas. |
| Tela de erro numa rota sem caminho, em volta das telas | Na rota raiz | Se uma tela não baixar, o menu continua visível para ir a outra. |
| Empresas novas só com fonte que confirme vaga de desenvolvimento e onde publica | Incluir todas as pedidas | Regra do projeto: não adivinhar. As que ficaram de fora estão na resposta da etapa. |
| Empresas acompanhadas pelo botão vão para `dados/empresas-acompanhadas.json`, fora do Git; `empresas.json` fica só com a lista conferida | Gravar tudo no `empresas.json` | O repositório é público, e a lista do botão mostra onde a pessoa se candidatou. |
| Empresa nas duas listas aparece uma vez, com os dados da lista conferida, e o botão não grava de novo | Mostrar as duas versões | A lista conferida tem cidade, sistema e link checados; a do botão é tirada da vaga. |
| O arquivo de `dados/` pode não existir: vale como lista vazia, e o primeiro clique cria a pasta | Exigir o arquivo | Quem clona o projeto começa sem ele. A lista conferida continua obrigatória, porque faz parte do projeto. |

## Fase 10: design system

| Escolha | Alternativa | Motivo |
| --- | --- | --- |
| Direção "Papel": fundo creme, terracota como destaque, Fraunces nos títulos e Source Sans 3 no texto, com o anel de nota da direção "Sinal" | "Grafite" (neutra, de ferramenta) ou "Sinal" (painel de dados) | Escolhida entre três prévias nos dois temas. Dá ao radar uma cara própria, sem perder a leitura de ferramenta. |
| Fontes dos pacotes `@fontsource-variable`, com `@font-face` próprio que aponta só para o arquivo latino de peso variável | Google Fonts por link, ou o CSS completo do pacote | Nada é pedido à internet. Um arquivo variável cobre todos os pesos, e são 65 KB nas duas fontes. O CSS do pacote traria os arquivos de cirílico, grego e vietnamita para o build. |
| Cada cor é um token com nome de uso (fundo, superfície, texto, destaque, sucesso, alerta, perigo, info, e a versão "suave" de cada estado), com claro e escuro no mesmo lugar por `light-dark()` | Dois blocos de variáveis, um dentro de `@media (prefers-color-scheme: dark)` | Um token, um lugar. `light-dark()` segue o `color-scheme` do elemento, então `data-tema="escuro"` força um trecho da página, o que a tela Design System precisa para mostrar os dois temas lado a lado. |
| `--color-*: initial` no `@theme` tira a paleta padrão do Tailwind | Só combinar de não usar `blue-500` | Uma cor fixa nem vira classe: `bg-blue-500` não gera CSS. O build é conferido para cada classe de cor usada existir. |
| Escala de texto de razão 1,2 a partir de 16 px, raios com nome (`campo`, `cartao`, `pilula`), duas sombras (`cartao`, `elevada`) e três durações | Valores soltos em cada tela | A mesma medida em todo lugar, e uma mudança de estilo é feita num arquivo só. |
| Contraste conferido por script para cada par de texto e fundo nos dois temas (pior caso 5,61:1) e para borda de campo e anel da nota (3:1) | Conferir só na tela pronta | As cores são escolhidas antes de entrar no código; o roteiro das 11 telas confirma no fim. |
| "Reduzir movimento" do sistema zera animações e transições numa regra global | Tratar em cada componente | Nenhum componente novo esquece a regra. |
| Componentes próprios em `componentes/ui/` (Botao, Cartao, Badge, AnelNota, CabecalhoPagina), sem biblioteca de componentes; ícones do `lucide-react` | shadcn/ui, Radix ou MUI | Regra do projeto. São poucos componentes, e cada um é um arquivo curto que dá para explicar inteiro. O lucide importa só os ícones usados. |
| `estiloDeBotao()` devolve as classes, e `<Botao>` usa a mesma função | Um `<Botao as="a">` polimórfico | Link que parece botão continua sendo `<a>` ou `<Link>`, com a semântica certa, sem tipagem polimórfica complicada. |
| Botão ocupado com `aria-disabled`, não `disabled` | `disabled` | O botão continua no Tab e o leitor de tela anuncia que está indisponível; `disabled` some do teclado. |
| Faixas da nota: 80 ou mais é "ótima", de 60 a 79 é "boa", abaixo de 60 é "baixa" | Só a cor | A faixa vai no `aria-label` do anel ("Nota 82 de 100, ótima") e escrita embaixo dele; a cor só reforça. O corte de 60 é o mesmo da nota mínima do Top 10. |
| O anel é um SVG com `role="img"` e um `aria-label` com a frase inteira; número e faixa visíveis ficam `aria-hidden` | Deixar o leitor ler o número solto | O leitor de tela ouve uma frase só, sem repetir o número. |
| Campo de texto, Select, Tabela, Modal, Aviso, Estado vazio e Esqueleto também em `componentes/ui/`; `estilos.ts` saiu e sobrou `mensagemDoErro.ts` | Manter as strings de classe soltas em `estilos.ts` | Cada tela usa o componente, e o visual muda num lugar só. |
| Select é o `<select>` nativo com a seta desenhada por cima | Um select próprio com lista suspensa | O nativo já funciona com teclado, leitor de tela e celular. |
| Modal usa `<dialog>` com `showModal()` | Modal feito com div e foco controlado à mão | O navegador prende o foco, fecha com Esc e devolve o foco a quem abriu. Nenhuma tela precisa de modal hoje; ele aparece na tela Design System. |
| Aviso não some sozinho e, nas telas, fica no lugar da mensagem antiga; a versão flutuante (toast) é uma opção do componente | Toast que some depois de alguns segundos | Mensagem que some sozinha atrapalha quem lê devagar ou usa leitor de tela (WCAG 2.2.1), e mudar a posição mudaria o comportamento das telas. |
| Esqueleto com o rótulo "Carregando..." só para o leitor de tela | Esqueleto sem texto, ou só o texto | Quem enxerga vê a forma do conteúdo chegando; quem usa leitor de tela continua ouvindo o que está carregando. |
| Botão com variante `link` para ação no meio do texto ("Mostrar todas", "Limpar filtros") | `<a href="#">` | Não muda de página, então é botão; só a aparência é de link. |
| Pesos recalibrados ×100/115: os bônus máximos somam exatamente 100, e um teste falha se passarem disso | Baixar só o ponto de partida, ou dividir a soma na hora de mostrar | Antes somavam 115 e o teto cortava: 16 vagas diferentes empatavam em 100. Proporcional mantém o peso relativo de cada critério e as faixas cheias; os motivos continuam somando a nota mostrada. |
| Nota parcial não perde pontos por ser parcial | −10 para nota parcial | O aviso "Confira inglês e anos de experiência" já diz que falta conferir, e o Top 10 limita vagas por fonte. |
| Estágio com nota parcial e sem menção a matrícula no resumo mostra "Confira se exige matrícula" | Descontar sem saber | O resumo do velrino nem sempre traz os requisitos. Quando traz, o desconto de matrícula já pega e o aviso não se repete. |
| Tela Design System em `/design-system`, com cada exemplo em duas colunas, `data-tema="claro"` e `data-tema="escuro"` | Um botão que troca o tema da página inteira | Os dois temas ficam lado a lado na mesma imagem, o que serve de vitrine no portfólio, e mostra que os tokens funcionam por trecho. |
| A vitrine usa os componentes de verdade, inclusive o card de vaga com dados fictícios | Desenhos dos componentes | O que aparece ali é o que as telas usam: se um componente quebrar, a vitrine quebra junto. |
| Cabeçalho de página aceita `nivel={3}` | Duplicar o componente para a vitrine | A página precisa de um só h1. |
| Tela Design System sem link: abre só pelo endereço `/design-system` | Link no rodapé ou item no menu principal | É vitrine do portfólio, não tela de uso diário. O link no rodapé chamava atenção sem uso; as imagens do README já mostram a tela. |

## Fase 11: Top 10 do dia

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Login do Google com `fetch`, PKCE e `state` | Pacotes `googleapis` e `@google-cloud/local-auth` | São dois endereços oficiais (autorização e token). Sem biblioteca nova, o fluxo inteiro cabe em poucos arquivos e dá para explicar cada passo. |
| O Google volta para `127.0.0.1:<porta do site>/api/gmail/retorno`, e o site repassa para a API | Abrir um servidor temporário numa porta qualquer | O navegador fica numa origem só, e a proteção de Host e Origin da API continua valendo. Cliente "App para computador" aceita qualquer endereço local. |
| Depois do login, a API confere que o escopo é só `gmail.readonly` e que a conta é a do `GMAIL_CONTA` | Confiar no que foi pedido | Na tela do Google dá para entrar com outra conta. Se algo não bater, o token é revogado na hora e nada é guardado. |
| Só o token de renovação vai para `dados/gmail-token.json`; o token de acesso fica na memória | Guardar os dois | O de acesso vence em uma hora. Guardar menos é expor menos. |
| O pedido de login fica na memória, vale 10 minutos e uma vez só | Guardar no banco | Se a API reiniciar no meio, basta clicar de novo. Um retorno repetido ou atrasado é recusado. |
| A volta para a tela Sistema leva só um código (`?gmail=conectado`), e o texto fica no site | Mandar a mensagem no endereço | Um link de fora não consegue pôr uma frase inventada na tela. |
| Decodificador de e-mail (MIME) próprio | Biblioteca como `mailparser` | Os alertas só precisam de cabeçalhos, partes de texto, base64 e quoted-printable. Os testes cobrem cada caso. |
| Um comando salva um alerta real de cada fonte em `dados/amostras/`, fora do Git | Escrever os leitores a partir de suposições | O formato de cada alerta vem do e-mail real. Os testes copiam só a estrutura, com dados fictícios, e as amostras são apagadas quando os leitores ficam prontos. |
| Os alertas chegam por encaminhamento automático, e a busca no Gmail usa o remetente original (`from:(indeed.com OR …)`) | Buscar pelo texto do e-mail | As amostras mostraram que o encaminhamento automático mantém o From do site. Procurar o nome do site no texto pega newsletters, que citam linkedin.com no rodapé. |
| O leitor do Indeed lê a parte em texto do e-mail, em blocos | Ler o HTML | O texto vem organizado: título, "Empresa - Local", linhas opcionais, idade e link. O HTML muda de layout com mais frequência. |
| A vaga do e-mail guarda o link de rastreio como veio | Seguir o link até o anúncio | Abrir páginas do Indeed é proibido. O id da vaga sai da empresa, do título e do local, porque o link de rastreio muda a cada e-mail. |
| E-mail lido e vagas dele gravados na mesma transação, em `EmailLido` | Marcar os e-mails como lidos no Gmail | O acesso é só de leitura. Uma falha no meio não deixa e-mail marcado sem as vagas, e a próxima leitura continua de onde parou. |
| Formato desconhecido vira `reconhecido = false`, sem vaga, e aparece na tela Sistema | Tentar adivinhar os campos | Nada é inventado: a pessoa abre o e-mail no Gmail. Um site conhecido ainda sem leitor cai no mesmo caso. |
| Mesma empresa e mesmo título de outra fonte vira uma linha em `OrigemVaga`, não uma vaga nova | Marcar como repetida, como nas coletas do GitHub | Assim a vaga aparece uma vez só, com todas as origens. A chave é a mesma da fila (`chaveDoCargo`). |
| A leitura de e-mails acontece junto com "Buscar vagas novas" e aparece na lista de coletas como `email` | Um botão separado | É mais uma fonte. Com o Gmail desconectado, não registra nada. |

## Já me candidatei

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| "Já me candidatei" cria a candidatura direto como Enviada, com um evento só e a observação "feita direto no site" | Criar como Autorizada e mudar para Enviada | A candidatura não passou pelo radar. A linha do tempo mostra o que aconteceu de fato. |
| A cópia das respostas fica vazia, no idioma do currículo escolhido | Gerar as respostas do perfil | O que foi escrito ficou no site da vaga. Guardar respostas que não foram enviadas seria inventar histórico. |
| Desfazer apaga a candidatura e devolve a vaga à fila, só nos primeiros 10 minutos e só se ela ainda tiver aquele único evento | Desfazer a qualquer momento | Serve para o clique sem querer. Depois de outro registro, apagar perderia histórico. |
| O aviso com "Desfazer" fica no layout, num lugar só, e some em 10 segundos, mas para enquanto o mouse ou o foco estão nele | Aviso dentro do cartão, que não some | O cartão sai da fila na hora e levaria o aviso junto. Parar o tempo no foco dá a quem usa teclado ou leitor de tela o tempo que precisar. |
| Candidatura na mesma empresa nos últimos 30 dias é conferida pelo nome da empresa normalizado, antes de confirmar | Bloquear | Pode haver motivo para se candidatar de novo. O aviso mostra cargo, status e data, e você decide. |

## Top 10 de hoje

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A lista do dia fica gravada no banco (`TopDoDia` e `ItemDoTop`), escolhida na primeira abertura | Recalcular a cada abertura | Uma coleta no meio do dia mudaria a ordem. Gravada, a lista fica igual ao recarregar, como foi pedido. |
| O dia é o do relógio do computador, não o de Greenwich | Usar UTC | Em UTC a lista viraria às 21h no Brasil. |
| A escolha é uma função pura (`escolherTop`): em ordem de nota, pula a empresa que já entrou e a fonte que já tem 4 | Montar a regra numa consulta SQL | A regra fica testável sem banco e fácil de explicar. São poucas vagas, então filtrar no Node custa pouco. |
| Uma vaga que sai é reposta pela próxima que respeita os limites, sempre no fim, sem passar do tamanho da primeira escolha | Escolher a lista de novo | As vagas que você já viu não mudam de lugar. A que saiu não volta como reposição. Se o descarte for desfeito, ela volta ao lugar dela. |
| Nota mínima de 60. Com menos de 10 vagas boas, a lista fica menor | Completar até 10 | Foi pedido assim: nunca completar com vaga ruim. |
| A escolha roda numa transação `serializable`, com até 3 tentativas em conflito | Sem transação | Duas abas abertas na virada do dia poderiam gravar duas listas. |
| "Descartar" no Top 10 é o mesmo "Pular" da fila, com motivo e Desfazer | Criar outro estado de vaga | Uma ação só, com o mesmo histórico. Só o nome do botão muda. |
| Por enquanto, "Autorizar" leva às respostas no detalhe da vaga | Autorizar e abrir o site num clique | Autorizar e abrir com as respostas para copiar é a etapa 3. |
| O Top 10 virou a tela inicial e a fila passou para `/fila` | Deixar a fila no início | É a tela que você quer ver ao abrir o radar de manhã. |
| As fontes do GitHub aparecem como "GitHub · repositório" | Só o nome do repositório | A origem fica clara ao lado de LinkedIn e Indeed. |

## Vagas afirmativas

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A vaga afirmativa para um grupo do perfil ganha etiqueta e prioridade no Top 10, sem bônus na nota | Bônus de +5 | Os bônus máximos já somam 100. Um bônus a mais obrigaria a tirar pontos de outro critério e mudaria a nota de todas as vagas. Você escolheu manter os pesos. |
| No Top 10, as afirmativas em que você se encaixa vêm antes, ainda com nota 60 ou mais e com os limites por empresa e por fonte | Usar só no desempate | Foi pedido assim. Na mesma empresa, a afirmativa fica com a vaga da empresa, mesmo com nota menor. |
| Os grupos ficam numa lista fechada, no perfil do banco local | Texto livre | A leitura do anúncio já conhece esses seis grupos, e uma lista fechada é validada pelo Zod. |
| Grupo que você não marcou continua como aviso | Esconder | Você ainda vê que a vaga é reservada e decide. |
| "Mulheres cis" e "for women" contam sozinhas como reserva. As outras frases precisam de "exclusiva", "afirmativa", "somente" ou "only" | Qualquer menção a mulheres | "Incentivamos a candidatura de mulheres" não é vaga reservada. |

## Autorizar e enviar sem erro

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| "Autorizar e abrir" abre o site com `window.open` no próprio clique e só depois chama a API | Abrir depois de autorizar | Depois de esperar a API, o navegador bloqueia a aba nova. A aba abre com `noopener` e `noreferrer`, então o site da vaga não controla a aba do radar. |
| No Top 10, "Autorizar e abrir" abre uma janela com currículo, aviso de respostas incompletas e link para revisar | Autorizar direto do cartão | A cópia das respostas fica fixa ao autorizar. A janela mostra o que falta antes, sem sair da lista. |
| O status "autorizada" aparece como **Falta enviar** | Criar um status novo | O status já significava isso. Só o nome na tela mudou, sem migração. |
| "Enviei" confere candidaturas **enviadas** na mesma empresa nos últimos 30 dias, pela data de envio | Pela data de autorização | O aviso é sobre o que chegou à empresa. Uma autorizada há 40 dias e enviada ontem conta. Se a conferência falhar, o radar pergunta em vez de registrar sem conferir. |
| "Abrir e-mail" é um link `mailto` com o primeiro e-mail do anúncio, o cargo no assunto e a apresentação no texto | Enviar e-mail pelo radar | O radar nunca envia. `mailto` não anexa arquivo, então você anexa o PDF e envia. Sem e-mail no anúncio, o destinatário fica em branco. |

## Abrir com dois cliques

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| `iniciar-radar.bat` confere Node, Docker, `.env` e dependências, e chama o mesmo `npm run dev` de sempre | Um script separado que repete os passos | Um caminho só para subir o radar: o que funciona no terminal funciona no clique. |
| O Docker fechado é detectado com `docker info` antes de tudo, com uma mensagem que diz o que fazer | Deixar o erro do Docker Compose aparecer | O erro do Compose fala em "daemon" e "pipe", o que não ajuda. |
| O navegador abre só quando `/saude`, pelo site, responde | Abrir na hora | Pelo site, `/saude` só responde com a API e o banco de pé. Abrir antes mostraria uma página de erro. |
| Com o radar já aberto, o `.bat` só abre o navegador | Subir de novo | O Vite recusa um segundo site na mesma pasta, e a API daria erro de porta em uso. |
| O `.bat` fica com fim de linha CRLF, fixado no `.gitattributes` | Seguir o `eol=lf` do resto | O `cmd` pode errar o `goto` em arquivo com LF. |
| A coleta automática roda dentro da API: confere ao subir e a cada 30 minutos, e coleta se a última, de qualquer fonte, tem 6 horas ou mais | Agendador do Windows | Não precisa configurar nada no sistema. Um computador que dormiu coleta logo ao acordar. A busca pelo botão conta, então as duas não se repetem. |
| `COLETA_AUTOMATICA=nao` desliga | Sem opção | Na demonstração e em testes, a coleta não pode ler o Gmail de verdade para dentro de outro banco. |

## Consultas simultâneas na mesma conexão

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Dentro de transação interativa, só consultas sem `include`. O Top do dia escolhe os ids na transação e carrega as vagas completas depois | Deixar o `include` na transação | Com `include`, o Prisma busca as relações em paralelo na mesma conexão da transação. O pg 8 avisa e o pg 9 vai recusar. |
| A lista da fila usa `Promise.all` em vez de `$transaction([...])` | Consultas uma a uma dentro da transação | Fora da transação, cada consulta usa uma conexão do pool, sem disputa. A contagem pode diferir da página se uma coleta gravar no mesmo instante, e se acerta no próximo carregamento. |
| Um teste de banco em arquivo próprio escuta os avisos do processo | Confiar na leitura do código | O pg avisa só uma vez por processo. Num arquivo próprio, o teste é o primeiro a consultar e pega o aviso se ele voltar. |

## Perfil da demonstração

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O perfil da demonstração se chama Juliane Demo | Ana Demo | Pedido da Juliane. Empresas, vagas, e-mail e telefone continuam fictícios. |

## Fase 12: extensão "Preencher com o radar"

Regra: o radar nunca envia nem navega sozinho. Preencher só acontece no clique da usuária, e ela confere e envia.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O clique no ícone abre o painel e já preenche. Os botões do painel só repetem na mesma página | Um botão "Preencher" dentro do painel | Pela documentação do Chrome, o clique no ícone dá a permissão `activeTab`, e ela vale até a aba mudar de site ou fechar. Não diz que um clique dentro do painel também dá. |
| Permissões `activeTab`, `scripting`, `sidePanel` e `storage`, sem `content_scripts` | Acesso permanente a todos os sites | A extensão só lê a página em que você clicou. Um teste confere o manifesto. |
| `host_permissions` só para `http://127.0.0.1/*` | CORS na API | É o que deixa a extensão falar com a API local. Efeito colateral: ela também pode agir em páginas servidas em 127.0.0.1, como o próprio radar e as páginas de teste, mas só quando você pede. |
| ID fixo, pela chave pública no `manifest.json`. A API aceita a origem `chrome-extension://<esse ID>` e mais nenhuma extensão | Aceitar qualquer `chrome-extension://` | Outra extensão instalada no navegador não consegue ler os seus dados. A chave pública não é segredo; a privada não existe no projeto, porque a extensão não vai para a loja. |
| Painel lateral do Chrome (`sidePanel`) | Painel desenhado dentro da página da vaga | O site da vaga não lê o painel, e o painel não briga com o layout da página. |
| O campo é reconhecido pelo rótulo, `aria-label` e `placeholder`, e depois por `name`, `id` e `autocomplete`, em português e inglês, numa função pura | Uma lista por site | Funciona em formulários que o radar nunca viu, e a regra é testada sem navegador. O que a pessoa vê vale mais que o nome técnico. |
| Só escreve em campo vazio. O radar lembra o que escreveu; se você mudar o texto, o campo passa a ser seu | Sobrescrever com os dados do perfil | Nunca troca uma resposta sua. Na segunda vez, os campos que o radar preencheu continuam contados como dele. |
| Formulário com campo de senha não é tocado, e campos com senha, login, usuário, captcha ou código de verificação no nome também não | Confiar só no tipo do campo | Um login na mesma página da vaga tem campo de e-mail, e o radar não pode preencher o login. |
| Listas de opções, datas, números e caixas de marcar ficam para você, com borda amarela nos que estiverem vazios | Escolher a opção parecida | Escolher a opção errada é pior que deixar em branco. |
| Resposta maior que o limite do campo não é cortada: o campo fica amarelo com o motivo | Cortar no limite | Cortar mudaria o sentido do texto. |
| "Salário atual" não recebe a pretensão salarial | Qualquer campo de salário recebe a pretensão | São perguntas diferentes. |
| As respostas vêm da cópia guardada ao autorizar; o contato vem do perfil atual | Gerar tudo de novo | As respostas são as que você conferiu. A cópia não guardou o contato, que muda pouco. |
| A extensão acha a candidatura em Falta enviar comparando o endereço da aba com o link de candidatura e o link da vaga. Sem achar, o painel lista as candidaturas em Falta enviar para escolher | Pedir sempre para escolher | Quem abre pelo "Autorizar e abrir" cai direto no formulário certo. |
| O endereço da aba vai no corpo de um POST | `GET ?url=` | O endereço não fica em log de URL. |
| LinkedIn bloqueado sempre; Gupy bloqueada até a última etapa da fase | Liberar tudo | Decisão da Juliane, depois de ler os termos de uso da Gupy. A Gupy entra com uma opção para desligar. |
| Um teste lê o código da extensão e falha se aparecer clique, envio de formulário, navegação, leitura de cookie ou `fetch` fora de 127.0.0.1 | Confiar na revisão | A regra central vira teste. |
| Painel e configurações em TypeScript puro, com `textContent`; as cores vêm de `tokens.css`, o mesmo arquivo do site | React | O painel é pequeno. Sem framework, a extensão fica leve. Nada da página vira HTML. |
| O estado de cada aba fica em `chrome.storage.session` | `chrome.storage.local` | Some quando a aba ou o navegador fecha. |
| O script que preenche a página sai num build separado, em um arquivo só (IIFE) | Um build só | O Chrome injeta esse arquivo como script comum, sem `import`. |
| `@types/chrome` como dependência de desenvolvimento | Escrever os tipos à mão | São só os tipos da API de extensões; nada disso vai para dentro da extensão. |

### Etapa 2: currículo

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O service worker baixa da API local o currículo escolhido ao autorizar, e a página recebe o arquivo pelo próprio campo (`DataTransfer`) | Pedir para você anexar sempre | É o mesmo arquivo que ficou guardado na candidatura. |
| Só campo de arquivo que diz "currículo", "resume" ou "CV" recebe o arquivo, mesmo escondido atrás de um botão do site | Qualquer campo de arquivo | Carta de apresentação e foto são outra coisa. Sites costumam esconder o campo de arquivo atrás de um botão próprio; nesse caso a borda vai para o rótulo. |
| Formato que o campo não aceita, site que limpa o campo e erro ao baixar deixam o campo amarelo com o motivo, e o resto é preenchido | Parar o preenchimento | Um problema no anexo não deve impedir o resto. |

### Etapa 3: Salvar no meu perfil

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Tabela própria `RespostaSalva`, com a pergunta como aparece no formulário e o texto | Guardar dentro do perfil | São respostas soltas, que crescem com o uso. Ficam no banco local, como o perfil. |
| A extensão compara a pergunta sem acento, maiúscula ou símbolo; salvar a mesma pergunta de novo troca o texto | Guardar uma chave calculada na API | A regra de comparação fica num lugar só, a extensão. "Você tem CNH? *" e "voce tem cnh" são a mesma pergunta. |
| O botão aparece só em pergunta de texto com rótulo, placeholder ou `aria-label` | Em todo campo amarelo | Nome técnico muda de site para site, e lista de opções e arquivo não têm resposta em texto. |
| Primeiro vale o que o radar sabe do perfil; a resposta salva preenche o que ele não sabe | A resposta salva antes | O perfil é a fonte principal. A resposta salva cobre as perguntas que o perfil não tem. |
| Ao salvar, o painel preenche de novo a mesma página | Só salvar | Você vê a resposta entrar no campo na hora. |
| A seção "Respostas salvas pela extensão" fica no Perfil, com editar e apagar | Uma tela nova | É dado do perfil, e o pedido foi uma seção nova no Perfil. |

### Etapa 4: Enviei no painel

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O Enviei do painel muda a candidatura para Enviada, com a data, e guarda a cópia do formulário numa coluna nova, `copiaPreenchimento` | Só mudar o status | O pedido foi guardar o que foi preenchido. A cópia aparece na página da candidatura, em "Formulário enviado". |
| A cópia é lida da página no clique em Enviei; se o formulário não estiver mais lá, vale a cópia feita logo depois de preencher | Ler só no clique | Depois de enviar, o site costuma trocar de página. O painel avisa quando a cópia veio do último preenchimento. |
| A cópia segue as mesmas regras do preenchimento: nada de senha, login, captcha ou formulário com senha; do arquivo, só o nome | Copiar tudo | A cópia fica no banco local e não pode guardar o que o radar nem toca. |
| Só registra se a candidatura ainda estiver em Falta enviar | Registrar de novo | Evita trocar uma cópia já guardada ou registrar duas vezes. |
| Antes de registrar, o painel confere as candidaturas enviadas para a mesma empresa nos últimos 30 dias e pergunta, como o Enviei do site | Registrar direto | O mesmo cuidado nos dois lugares. Se a conferência falhar, pergunta também. |
| A confirmação usa `<dialog>` nativo | Uma caixa dentro do painel | O foco fica preso nela, e Esc cancela e devolve o foco ao botão. |

### Etapa 5: Gupy

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A Gupy fica ligada por padrão, com a opção "Preencher também na Gupy" nas configurações da extensão; desligada, ela é bloqueada como o LinkedIn | Desligada por padrão | Decisão da Juliane: a Gupy entra com uma opção para desligar. O LinkedIn continua sempre bloqueado, sem opção. |
| Na Gupy valem as mesmas regras dos outros sites, no mesmo código: só no clique, sem clicar em Enviar, Próximo ou "Salvar e continuar", sem mexer em login, senha ou captcha e sem trocar o que já foi escrito | Um preenchimento próprio para a Gupy | Um código só para todos os sites. O teste de limites continua valendo para a Gupy. |
| Sem label nem aria, o rótulo do campo é o texto curto logo antes dele (irmãos anteriores do campo e de até dois pais) | Seletores próprios da Gupy | Formulários como os da Gupy mostram a pergunta como texto solto. Seletores de um site quebram quando o site muda, e não dá para testar com a Gupy de verdade. |
| A busca do texto para quando encontra outro campo ou o rótulo de outro campo | Pegar o primeiro texto que aparecer | Senão, um campo sem rótulo logo depois de "Cidade" receberia a cidade. Ele fica amarelo, sem o botão de salvar. |
| Teste com uma imitação fictícia (`paginas-de-teste/gupy.html`), sem acessar a Gupy | Testar no site | A regra do projeto proíbe automação na Gupy. Só a Juliane abre a Gupy, no próprio clique. |

## Fase 13: Telegram e Analisar vaga

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| mtcute 0.32.9 (MIT), versão fixa, para o MTProto | GramJS; tdl com a TDLib | Escolha da Juliane: o mtcute é mantido (versão de dezembro de 2026). O GramJS está sem versão nova desde fevereiro de 2025, e a TDLib pede um binário nativo grande. A versão fica fixa porque a biblioteca ainda está antes da 1.0. |
| Só dois arquivos importam o mtcute, e um teste confere que eles só usam métodos de leitura e de sessão | Confiar na revisão | Garante a regra "nunca envia, responde, entra nem sai" a cada mudança. O radar também não recebe atualizações em tempo real nem marca mensagem como lida. |
| Login pelo terminal (`npm run telegram:entrar`), com o código digitado pela Juliane | Login pela tela | Telefone, código e senha de duas etapas não passam pela API nem pelo navegador. A sessão e as chaves ficam em `dados/telegram`, e os erros mostram só o código do Telegram. |
| Os grupos escolhidos ficam no banco, com a última mensagem lida de cada um; o texto das mensagens não é guardado | Guardar as mensagens | Basta para ler só as novas. O que parece vaga vira vaga; o resto é descartado. |
| Na primeira leitura, cada grupo volta 3 dias, até 300 mensagens por leitura | Ler todo o histórico | Vaga antiga não serve, e ler muito de uma vez arrisca o limite do Telegram. O que passar de 300 fica para a próxima. |
| Cada grupo é uma fonte, "Telegram · nome do grupo", e a coleta registra uma linha só, "telegram" | Uma fonte "telegram" para todos | O nome do grupo aparece na vaga e no filtro, como ela pediu. |
| Os grupos iniciais vêm de `TELEGRAM_GRUPOS_INICIAIS` no `.env` | Escrever os nomes no código | Nomes reais não entram no Git. |
| A mesma função grava as vagas do e-mail e do Telegram, e agora também acha a mesma vaga pelo link de candidatura | Uma cópia para cada fonte | A regra de vaga repetida é uma só. |
| O leitor de vagas soltas separa várias vagas por linha de traços, por "Vaga:" repetido ou por parágrafo que começa com um cargo, e só aceita texto com cargo de tecnologia e dois sinais de anúncio | Um modelo de IA | Funciona sem rede e é testável. Quem procura emprego ou pergunta no grupo não vira vaga. |
| O alerta de golpe vale para o Telegram e para vagas analisadas, e ganhou contato no privado, fotos e dados pessoais; o Pix só conta como pagamento | Alertar em todas as fontes | Anúncio de site não costuma ter esses sinais, e "experiência com Pix" aparece em vaga séria. No "Quem me respondeu?" valem as mesmas regras. |
| tesseract.js 7.0.0 (Apache-2.0) com os idiomas de @tesseract.js-data/por e /eng (MIT), rodando na API | OCR no navegador | Os idiomas são copiados dos pacotes para `dados/ocr` e lidos de lá, então o Tesseract não tem de onde baixar nada. A imagem vai como arquivo e fica só na memória. |
| A imagem é conferida pelos primeiros bytes (PNG, JPEG, WebP ou BMP), com até 10 MB e 60 segundos de leitura | Confiar no tipo informado | O tipo do navegador pode mentir. |
| Vaga analisada à mão nunca é descartada, como a colada, e tem nota parcial quando o texto tem menos de 800 caracteres | Descartar como as coletadas | Você escolheu olhar. Texto curto raramente traz os requisitos. |
| Vaga analisada pode ser salva sem link: aparece "Sem link", e o detalhe tem um campo para colar o link depois | Exigir o link | Pedido da Juliane: vaga de grupo ou de print muitas vezes não traz link. Sem link, a vaga repetida é achada pela empresa e título, e a vaga ganha um id próprio (`sem-link:` e um UUID). A coluna `url` passou a aceitar vazio. |
| "Já me candidatei" salva a vaga e abre a mesma confirmação da fila | Uma confirmação nova | O currículo e o aviso de mesma empresa ficam iguais. |
| `PASTA_DADOS` troca a pasta `dados/` | Sempre `dados/` | Num teste desta fase, a API de demonstração leu o token do Gmail da pasta real e mostrou o e-mail na tela Sistema. Nada foi enviado nem mudou, mas a demonstração e os testes agora usam outra pasta. |

### Sessão do Telegram

A sessão em `dados/telegram/sessao.sqlite` dá acesso total à conta do Telegram, não só leitura: quem tiver o arquivo pode ler, enviar e apagar mensagens como a Juliane. Por isso:

- **Ela nunca entra em backup, nuvem ou sincronização.** Nem no Git, nem no OneDrive, Google Drive, Dropbox ou cópia para outro computador. Na fase 15 (notebook e PC), cada computador faz o próprio login com `npm run telegram:entrar` e tem a própria sessão, como o token do Gmail.
- `dados/` e `*.sqlite` estão no `.gitignore`, e um teste confere isso.
- Nenhum log nem saída mostra o conteúdo da sessão ou das chaves: os erros do Telegram aparecem só com o código, e o mtcute roda sem log.
- "Desconectar Telegram", na tela Sistema, pede confirmação, encerra a sessão no próprio Telegram e apaga o arquivo. Se o Telegram não responder, o arquivo é apagado mesmo assim, e a tela pede para encerrar a sessão pelo app, em Configurações, Dispositivos.

## Fase 14: demonstração pública

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A demonstração é o mesmo site com `--mode demo`: um servidor na memória responde as rotas da API | Um site separado; uma API hospedada | Todas as telas funcionam sem mudar. Nada roda num servidor, e não há banco para vazar. |
| No navegador, as regras vêm do domínio da API (nota, leitura de vagas, Top 10, localizador) | Respostas prontas para textos fixos | "Analisar vaga" e "Quem me respondeu?" funcionam com qualquer texto, com as mesmas regras do radar real. |
| Os dados são uma foto da API rodando no banco do `npm run demo`, validada com os mesmos esquemas Zod | Escrever os dados à mão | A foto tem o formato exato da API. Duas travas: o perfil precisa ser o da Juliane Demo, e todo link precisa ser de domínio fictício. Um teste repete a segunda trava no CI. |
| A tela Empresas da demonstração usa uma lista fictícia (`apps/api/demo/empresas.json`), escolhida com `EMPRESAS_CURADAS` na API da foto | A lista curada real | Pedido da Juliane: com empresas reais na tela, alguém poderia achar que ela se candidatou a elas. |
| As datas da foto são trazidas para perto do dia da visita | Datas fixas | "Publicada há 2 dias" continua verdade em qualquer dia, e o Top 10 é sempre o "de hoje". |
| Na demonstração, o Top 10 não limita 4 vagas por fonte | Manter o limite | Na foto, todas as vagas vêm da mesma fonte, e o Top teria só 5. |
| A demonstração ganhou 10 vagas fictícias (`apps/api/demo/vagas.json`) | Ficar com 11 | Para o Top 10 e a fila parecerem um dia de uso. |
| O servidor da demonstração só entra no build com `--mode demo` | Uma variável na hora de rodar | A comparação `import.meta.env.MODE === 'demo'` fica escrita no cliente, e o Vite apaga o trecho no build normal. Conferido: o build normal não tem a foto. |
| `npm run demo:conferir` procura no build o nome, os e-mails, o telefone e os links do perfil real, lidos do banco local, do `.env`, de `dados/perfil.json` e do git, sem mostrá-los | Procurar à mão | Roda em segundos, e um teste com o e-mail do git num arquivo falso confirmou que ele acusa. O único link com o usuário do GitHub é o do código, pedido na faixa. |
| Vercel com `npm ci --ignore-scripts`, cabeçalhos de segurança (CSP sem script de fora, sem iframe) e `rewrites` para as rotas do React | Configurar pela tela da Vercel | A configuração fica no Git. Sem os scripts de instalação, a Vercel não gera o Prisma nem compila o SQLite, que a demonstração não usa. A prévia local usa os mesmos cabeçalhos. |

### Trava do banco real

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| `migrate dev`, `migrate reset`, `migrate resolve`, `db push` e `db execute` se recusam a rodar quando o `DATABASE_URL` aponta para o `radar_vagas`. Nele, só `migrate deploy` aplica migrações; `generate`, `status` e `validate` não mexem no banco e continuam livres | Confiar em lembrar | Na fase 13, um `migrate dev --create-only` rodou com o `.env` do banco real. Só gerou o arquivo, mas poderia ter pedido um reset. |
| A trava fica no `prisma.config.ts` | Só nos scripts do npm | O Prisma carrega esse arquivo antes de qualquer comando, também no `npx prisma`. Um teste roda o Prisma de verdade com `migrate reset` apontado para o `radar_vagas` numa porta fechada e confere a recusa. |

## Fase 15: notebook e PC

A Juliane escolheu, entre três propostas, o pacote criptografado. As outras eram o notebook acessar o radar do PC por um túnel, e o banco num serviço na nuvem.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Um pacote `.radar` exportado num computador e importado no outro, levado por pasta do Google Drive ou pen drive | Túnel até o PC; banco na nuvem | Os dados continuam só com você: na nuvem fica um arquivo que ninguém abre sem a senha. Cada computador funciona sem o outro ligado. |
| AES-256-GCM, com a chave de 256 bits tirada da senha pelo scrypt (N = 2^17, r = 8, p = 1), sal de 16 bytes e IV de 12 bytes novos a cada pacote | AES-CBC com HMAC; PBKDF2; Argon2 | O GCM cifra e autentica: uma senha errada ou um byte mudado fazem o pacote recusar. O scrypt vem no Node, sem biblioteca, e torna caro testar senhas. Esses parâmetros são o mínimo recomendado pela OWASP. O Argon2 pediria uma biblioteca nativa. |
| O cabeçalho, com versão, parâmetros do scrypt, sal e IV, entra como dado autenticado | Só cifrar o conteúdo | Ninguém consegue trocar os parâmetros do arquivo sem invalidar o pacote. Na abertura, parâmetros fora do limite são recusados antes de gastar memória. |
| A senha nunca é guardada: nem no `.env`, nem em `dados/`, nem no navegador. Mínimo de 12 caracteres, digitada duas vezes ao exportar | Lembrar a senha | Uma senha gravada ao lado do pacote anularia a criptografia. Esquecer a senha perde só aquele pacote, não o banco. |
| A lista de arquivos é fechada: os currículos que o banco usa e `empresas-acompanhadas.json`. Ao importar, qualquer outro caminho faz recusar o pacote inteiro | Copiar a pasta `dados/` | A sessão do Telegram, os tokens do Gmail, o `.env` e o cache do OCR nunca vão, nem por engano. Um teste confere isso com arquivos falsos de segredo. |
| O banco vai inteiro, tabela por tabela, em JSON, e volta numa transação com `TRUNCATE`, inclusões das tabelas mães antes das filhas e ajuste das sequências | `pg_dump` | Não depende do Docker nem do `pg_dump` no PATH, e funciona pelo botão da tela. O pacote só é aceito com as mesmas migrações dos dois lados. |
| "Mudou" quer dizer: os seus dados mudaram. A impressão (SHA-256) cobre perfil, currículos, candidaturas, respostas, vagas que você pulou, autorizou, adicionou ou analisou, grupos escolhidos e empresas acompanhadas. A coleta não conta | Comparar o banco inteiro | Senão a coleta automática faria o importar recusar sempre. As vagas coletadas são refeitas pela próxima coleta. Um teste exige que cada tabela nova seja classificada. |
| O importar recusa sem "Descartar as mudanças deste computador" quando: este computador mudou desde a última sincronização, nunca sincronizou e já tem dados, ou o pacote é mais antigo que a última sincronização | Sempre trocar | Ninguém perde trabalho por esquecer de exportar. A mensagem diz qual dos dois é o mais novo. |
| Backup automático, criptografado com a mesma senha, em `dados/backups` antes de toda importação. Ficam os 10 mais novos | Sem backup | Mesmo descartando, dá para voltar. |
| O aviso no topo aparece com mudança sua e mais de 1 dia desde a última exportação ou importação | Contar só a exportação | Depois de importar no notebook, a referência é a importação: o que mudou desde ela não foi exportado. |
| O nome do pacote leva data e hora até os segundos, sem o nome do computador | Nome do computador no arquivo | Duas exportações seguidas não gravam uma por cima da outra, e o nome do arquivo, visível no Drive, não diz nada sobre você. |
| A sessão do Telegram nunca entra no pacote, como decidido na fase 13 | | Ela dá acesso total à conta. Cada computador faz o próprio `npm run telegram:entrar`. |

## Fase 16: vagas encerradas, recusadas e mais vagas brasileiras

### Etapa 1: vagas encerradas

O levantamento de 24/12/2026 mostrou que nenhuma das 88 vagas da fila vindas do GitHub era de issue fechada: todas estavam abertas. As vagas "já fechadas" eram anúncios antigos cuja issue ninguém fechou. 47 das 102 vagas da fila tinham mais de 30 dias; no backend-br, 17 de 20.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Não perguntar ao GitHub pelas issues fechadas desde a última coleta | Uma consulta extra por repositório, com `state=closed&since=` | A coleta já lê só issues abertas, e uma vaga que some de uma busca completa vira "possivelmente encerrada" na hora. A consulta extra só mudaria algo em dois casos que hoje não acontecem: busca incompleta, quando o repositório passa de 500 issues abertas (10 páginas de 50; a maior fonte devolveu 84), e coleta suspeita, com menos da metade das vagas da anterior. **Rever se alguma fonte passar de 500 issues abertas**: a tela Sistema mostra quantas vagas cada coleta recebeu. |
| "Vaga encerrada" é uma situação nova da vaga, `encerrada`, ao lado de nova, pulada e autorizada | Usar o `encerradaEm` da coleta; pular com o motivo "Vaga encerrada" | A coleta apaga o `encerradaEm` quando a issue reaparece, e a issue de uma vaga antiga continua aberta: a vaga voltaria à fila. A situação é decisão sua e a coleta nunca muda. Pular misturaria "não quero" com "fechou". |
| Aba "Encerradas" na fila, com "Reabrir" | Esconder sem volta | Dá para desfazer depois que o aviso some. |
| Na vaga com candidatura, a vaga continua autorizada e a candidatura muda para o status novo `encerrada`, com evento "A vaga foi encerrada." | Mudar a situação da vaga | A candidatura é o que você acompanha. Só autorizada e enviada mudam sozinhas: em entrevista ou oferta o processo pode seguir mesmo com o anúncio fechado, e o botão nem aparece. |
| Desfazer na candidatura é um evento novo, "Encerramento desfeito.", de volta ao status anterior, lido do próprio evento de encerramento | Apagar o evento | A linha do tempo só recebe inclusões. |
| O botão fica no Top 10, na fila e no detalhe, e o aviso com Desfazer usa o aviso do canto da tela, com o foco no Desfazer | O aviso dentro de cada página | O cartão some na hora, e o aviso continua visível em qualquer tela. |
| A vaga encerrada continua contando como "seus dados" na sincronização | | A impressão já cobre toda vaga com situação diferente de nova. |

### Etapa 2: candidaturas recusadas

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Recusada e Encerrada são os status finalizados (`STATUS_FINALIZADOS`) | Só Recusada | As duas terminam sem seguir adiante. |
| Falta enviar, cobrança e Top 10 não mudaram: já deixavam de fora qualquer status que não fosse o deles. Ganharam um teste para os dois status | Filtrar de novo em cada lugar | Falta enviar só lista autorizadas, a cobrança só os status que esperam retorno, e o Top 10 só vagas sem candidatura. O que fazia a recusada "subir" era a tela Candidaturas, ordenada pela novidade mais recente. |
| Na tela Candidaturas, as finalizadas vão para "Finalizadas", recolhida, abaixo das ativas. Filtrando por Recusada ou Encerrada, ela já vem aberta | Esconder as finalizadas | Continuam a um clique, e o "Quem me respondeu?" continua achando todas. |

### Etapa 3: padrão de 30 dias

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A fila e o Top 10 mostram 30 dias por padrão (`IDADE_PADRAO`), no lugar dos 90 decididos na fase 4. "Mostrar todas" continua | Manter 90 | O levantamento da etapa 1 mostrou que quase metade da fila tinha mais de 30 dias e era, na prática, vaga já preenchida. |
| A coleta continua gravando vagas novas de até 90 dias (`IDADE_MAXIMA_DA_COLETA`) | Usar o mesmo número | Com 30 também na coleta, "Mostrar todas" perderia as vagas entre 31 e 90 dias. |
| Idade na nota: +5 até 7 dias, 0 de 8 a 30, -9 depois de 30 | +5 até 7, +2 até 30, 0 até 60, -9 depois | Combina com o padrão da fila: o desconto começa onde a fila para de mostrar. |
| A demonstração recalcula as notas ao carregar a foto | Tirar a foto de novo | A API já recalcula ao abrir. Assim, a foto não precisa ser refeita a cada mudança de regra. |

### Etapa 4: mais vagas brasileiras

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| "Priorizar vagas no Brasil", no Perfil, desligado por padrão. Ligado, no Top 10, entre vagas com a mesma nota, a do Brasil vem antes da mais nova | Somar pontos à nota | A nota mede a vaga contra o perfil; o país é uma preferência de ordem. A afirmativa para você continua vindo antes de tudo. |
| "Do Brasil" é o país lido da vaga (`pais = 'Brasil'`): local no Brasil (cidade, estado, "Brasil") ou anúncio escrito em português | Uma lista de empresas brasileiras | O radar já lê o país de cada vaga para o filtro da fila. Uma lista de empresas teria de ser mantida à mão. |
| A ordem do Top 10 virou uma função do domínio (`ordenarParaTop`), usada pela API e pela demonstração | Repetir a ordem nos dois | As duas listas não podem divergir. |

Fontes brasileiras pesquisadas em 24/12/2026, sem adicionar nenhuma: cada uma foi conferida com uma requisição ao endereço público e ao `robots.txt`.

| Fonte | Como receber | Situação |
| --- | --- | --- |
| ProgramaThor | Feed RSS público em `programathor.com.br/jobs.rss` (33 vagas, 4 júnior). O `robots.txt` só fecha áreas de usuário e empresa | Boa candidata: RSS é feito para ser lido |
| Remotar | `api.remotar.com.br/jobs`, JSON paginado (5.092 vagas, 50 por página), sem documentação nem termos publicados; o site não tem `robots.txt` | Funciona, mas é a API interna do site: perguntar à Remotar antes |
| Trampos | `trampos.co/api/v2/opportunities`, JSON; o `robots.txt` libera tudo. Muitas vagas fora de tecnologia | Possível, sem documentação oficial |
| Coodesh | Sem RSS nem API pública; só o sitemap de vagas. Muitas vagas da Coodesh já chegam pelo backend-br e frontendbr | Sem acesso por programa; o alerta por e-mail já tem lugar no leitor, falta o formato |
| GeekHunter | O `robots.txt` fecha `/jobs` e `/vagas-` para robôs | Não usar |
| vagas.com.br | O `robots.txt` fecha `/api/` e `/vagas/pesquisas` | Não usar por programa |
| Gupy | O portal libera o `robots.txt`, mas não há API pública documentada | Busca rápida (etapa 5) ou alerta por e-mail |
| Repositórios do GitHub | Dos 15 da lista do backend-br, só frontendbr, backend-br e pydevbr (já lidos), datascience-br e react-brasil tiveram vagas novas em 30 dias; os outros estão parados | datascience-br e react-brasil são fáceis de somar, com pouco volume |

### Etapa 5: buscas rápidas e LinkedIn

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O radar não acessa o LinkedIn por programa: nada de robô, raspagem ou login. As buscas rápidas são links comuns que abrem no seu navegador, com a sua sessão | Ler as páginas de resultado | Os termos de uso do LinkedIn proíbem a coleta automática, e a conta é sua. |
| Endereços: vagas com `f_E=2` (nível de entrada), `f_TPR=r86400` (24 horas) e `geoId` do Brasil; posts com `datePosted="past-24h"`; Indeed com `fromage=1`; Gupy pela busca do portal | Só a palavra-chave | O filtro já vem aplicado. Se o site mudar os parâmetros, o botão abre a busca sem filtro, sem quebrar. |
| As buscas ficam no Perfil (`buscasRapidas`, JSON). Null quer dizer "as padrão"; salvar o perfil sem mexer nelas mantém null | Gravar sempre a lista | Uma melhoria nas buscas padrão chega a quem nunca as mudou. |
| A seção fica no fim do Top 10, com o lembrete de colar em Analisar vaga | Uma tela própria | É onde você decide o que fazer no dia. |
| Alertas do LinkedIn por e-mail: leitor novo, pelo formato do texto do alerta (título, empresa, local, selos e "Ver vaga: link"). A busca do Gmail pede só `jobalerts-noreply@` e `jobs-noreply@linkedin.com` | Todo e-mail de `linkedin.com` | O LinkedIn manda mensagens e notificações que virariam "não reconhecido". |
| O leitor foi escrito sem uma amostra real: neste computador o Gmail não está conectado. Os testes usam um alerta fictício com a estrutura pública dos alertas | Esperar a amostra | Se o formato real for outro, o leitor devolve "não reconhecido" (nada é inventado) e o e-mail aparece na tela Sistema; aí `npm run gmail:amostras -w @radar/api` guarda um exemplo para ajustar. |

### Telegram

O diagnóstico de 23/12/2026 leu 30 dias dos 5 grupos marcados: 3 estavam parados (nenhuma mensagem no período; a última de um deles era de 2024) e foram desmarcados. Os 2 ativos tiveram 27 e 18 mensagens; nenhuma era só imagem nem encaminhada. A maioria das vagas recusadas era sênior ou fora de desenvolvimento, e as regras de leitura estavam certas: o problema era volume.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A primeira leitura de um grupo volta 30 dias (`IDADE_PADRAO`), e não 3. Até 1.500 mensagens por grupo e por leitura | Manter 3 dias | Com poucas dezenas de mensagens por mês, 3 dias quase sempre davam zero. 30 dias é o que a fila mostra. |
| "Reler últimos 30 dias" por grupo marcado, que lê do começo do período e reavalia as notas se entrou vaga nova | Apagar a última mensagem lida e esperar a coleta | Serve depois de mudar uma regra. As repetidas são reconhecidas como na coleta. Os totais "até agora" do grupo não somam de novo as mensagens relidas, e a última mensagem lida nunca volta. |
| Ao lado de cada grupo marcado: mensagens nos últimos 30 dias e a data da última, com o selo "Parado" quando é zero. Vem de uma contagem a cada leitura, gravada no grupo | Contar ao abrir a tela | A tela Sistema não conecta ao Telegram. A contagem para em 3.000 mensagens, o que já é um grupo bem vivo. Os campos novos não entram na impressão da sincronização. |
| Mensagem curta com palavra de cargo e link de vaga (Gupy, LinkedIn Jobs, Lever, Greenhouse, Workable, InHire, Sólides, Recrutei, Kenoby, Breezy, BambooHR, ou endereço com `jobs`, `vagas`, `careers`, `apply`...) vira vaga sem os 2 sinais de anúncio | Exigir sempre 2 sinais | É o formato comum de "Dev Front Jr na Empresa X: link". Um link qualquer não basta, e pedido de vaga ("procuro...") continua recusado. |
| Mensagem encaminhada é lida como as outras, e imagem sem legenda é ignorada sem erro | Ignorar encaminhadas | O texto encaminhado é o anúncio original. Ler a imagem (OCR) fica para depois: o diagnóstico não achou nenhuma. |
| "Especialista" e "consultor(a)" contam como palavra de cargo | | Apareciam em anúncios de TI recusados por falta de cargo. A nota continua descartando sênior e o que não é desenvolvimento: dos 2 grupos, os consultores eram SAP sênior. |
| Vaga só de estágio é descartada ("Vaga de estágio"). "Estágio ou júnior" conta como júnior. Estágio colado à mão fica com -30, sem descarte | Nota por estágio, com o desconto da matrícula | Você já concluiu o curso. A vaga colada é escolha sua: a nota mostra o motivo, mas não some. O motivo e o aviso da matrícula saíram; "Cita curso em andamento" continua. |
| Pleno I, Pl 1, "pleno de entrada" e "pleno inicial" ganham -5, no lugar do -20 do pleno comum | Tratar como pleno comum | São vagas de entrada que pedem um pouco mais que júnior. |
| `npm run telegram:diagnostico` pelo mesmo cliente do radar, aceitando um link t.me ou um @nome | O script com o mtcute direto | Só `cliente.ts` e o login falam com o Telegram, e só com métodos de leitura: o teste de limites continua valendo. Consultar um grupo público pelo endereço não entra nele. Link de convite (t.me/+...) é recusado, porque só serve para entrar. A saída mostra títulos e motivos, nunca o texto inteiro. |
| A foto da demonstração trocou duas vagas de estágio por trainee | Aceitar um Top com 8 | Com o estágio descartado, a demonstração perderia duas vagas do Top 10. |

### Vaga repetida entre grupos

O diagnóstico do Telegram mostrou a mesma "Desenvolvedor Back-end Pleno" nos dois grupos marcados, sem empresa no anúncio: a regra de empresa + título não a reconhecia.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Na gravação de Telegram e alertas por e-mail, a ordem é: empresa + título; mesmo link de candidatura, normalizado e sem rastreio (`utm_*`, `ref`, `gclid`...); e, se falta a empresa em um dos dois, mesmo título normalizado + texto mais de 90% parecido, postado até 7 dias antes ou depois | Só a regra de empresa + título | Grupos repostam o mesmo anúncio com outro rastreio no link, ou copiam o texto com emojis e caixa alta. |
| A repetida não vira vaga: ganha uma origem a mais ("também apareceu em"), como já acontecia com o mesmo link de candidatura | Criar e marcar como repetida | A fila fica sem duplicatas, e a vaga mostra os dois grupos. |
| Só o link de candidatura conta, não o do anúncio | Comparar os dois | No Telegram, o link do anúncio é o da mensagem: igual para as várias vagas de uma mensagem só. |
| Similaridade pelo coeficiente de Dice sobre pares de palavras seguidas, sem acento, caixa, pontuação e links | Distância de edição | Barata para textos longos, e ignora emoji, caixa alta e o link com outro rastreio. A comparação só roda entre vagas com o mesmo título, então quase nunca. |

## Fase 17: vagas do Discord (Vaguinhas)

O Vaguinhas é um bot de código aberto ([vaguinhas-bot](https://github.com/matheusaudibert/vaguinhas-bot)) que consulta a [api-vagas](https://github.com/matheusaudibert/api-vagas) a cada 5 minutos e posta cada vaga nova num canal escolhido por nível (`/junior`). O formato foi conferido no código dele (`src/messages/vaga.js`).

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Ler o canal do Discord com um bot seu | Ler a api-vagas direto | A api-vagas devolve só a vaga mais recente de cada nível: lida a cada coleta (de 6 em 6 horas), perderia quase todas. O canal guarda o histórico. E foi o pedido. |
| Só a API REST do Discord, com `fetch` e só `GET` (`/channels/{id}` e `/channels/{id}/messages`), num arquivo só (`modulos/discord/cliente.ts`) | discord.js com o gateway | Ler o histórico não precisa de conexão aberta. Sem biblioteca, não há como enviar ou reagir por engano; o teste de limites confere que só o cliente fala com o Discord e só com GET. |
| Permissões mínimas: "View Channels" e "Read Message History" (`permissions=66560`), Message Content Intent ligado, Public Bot desligado | Administrador | O bot só precisa ver o canal. Sem o intent, as mensagens de outro bot chegam vazias; o radar percebe e avisa. Com Public Bot desligado, só você o adiciona a um servidor. |
| O token e o id do canal ficam no `.env` (`DISCORD_TOKEN`, `DISCORD_CANAL`) | Um arquivo em `dados/` | Uma linha a mais no arquivo que já guarda as outras configurações e já fica fora do Git. O erro de configuração mostra só o nome da variável, nunca o valor, e as mensagens de erro do cliente nunca repetem o token. |
| O Vaguinhas manda mensagens "Components V2": o texto vem em `components`, não em `content`. O leitor junta os textos (título `# ...`, descrição, "**Nível:**", "**Tecnologias:**", "**Modelo:**", "**Local:**") e os botões ("Link da vaga", "Empresa X"). Também lê embeds, e texto comum só com link | Ler só `content` | Sem isso, nenhuma vaga do Vaguinhas seria lida. |
| A chave da vaga é o link da vaga, normalizado e sem rastreio; a mesma vaga em outra fonte vira só mais uma origem, pela regra do link de candidatura | O id da mensagem | Foi o pedido, e o mesmo anúncio repostado tem outra mensagem. |
| Primeira leitura de 7 dias; depois, desde a última mensagem lida; Reler volta 30 dias. Até 1.500 mensagens por leitura; a contagem dos 30 dias para em 3.000 | O mesmo do Telegram (30 dias na primeira) | Foi o pedido: o Vaguinhas posta muito, e 7 dias bastam para começar. |
| O estado do canal (`CanalDiscord`) vai no pacote da sincronização, sem contar como mudança sua | Deixar fora | No outro computador, a leitura continua de onde parou. O token não vai: cada computador tem o seu `.env`. |
| A fase ficou na branch `fase-17-discord`, criada a partir da `fase-16-vagas-encerradas` | A partir da main | O cartão e a gravação usam o que a fase 16 mudou (releitura, vaga repetida entre fontes). |


### Mudança de plano: o Discord fica opcional e desligado

As vagas do Vaguinhas devem entrar direto no radar, sem o Discord. O código da fase 17 continua, desligado por padrão, para uso futuro.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| `DISCORD_LIGADO=sim` no `.env` liga o leitor; vazio, ausente ou `nao` deixa desligado | Apagar a fase 17, ou deixar ligado sempre que houver token | Foi o pedido. Uma chave explícita evita que um token esquecido no `.env` ligue a leitura. |
| Desligado, o servidor usa `criarServicoDiscordDesligado`: não conecta ao Discord nem lê o banco, não entra na lista de leitores da coleta, a releitura responde 409 `DISCORD_DESLIGADO` e o cartão some da tela Sistema (estado `desligado`) | Mostrar o cartão com os passos | Um cartão de configuração na tela principal convida a configurar o que não vai ser usado. A rota continua montada, para o cartão saber que deve sumir. |
| Os passos do Discord saíram de "Como usar" e foram para a seção "Opcional" do README, com o passo de ligar | Manter onde estavam | Foi o pedido. |

#### De onde vêm as vagas do Vaguinhas (levantamento de 23/12/2026)

O vaguinhas-bot (`src/api.js`) consulta a api-vagas a cada 5 minutos, uma rota por nível, e posta quando o `link_vaga` muda. A api-vagas (`src/services/MeuPadrinhoService.js`) não tem fonte própria: chama a API interna do [Meu Padrinho](https://meupadrinho.com.br), `meupadrinho.com.br/api/vagas?niveis=<nível>&page=0`, depois `/api/vagas/<id>` e `/api/vagas/<id>/tecnologias`, e devolve só a primeira vaga do nível. O Meu Padrinho, por sua vez, junta vagas de outras plataformas (campo `plataforma`), achadas por um "agente de IA que vasculha o LinkedIn e outras plataformas".

- O robots.txt do Meu Padrinho libera os demais robôs, mas os Termos de Uso (seção 8, "Uso Indevido e Proibição de Coleta Automatizada") proíbem "quaisquer técnicas automatizadas, como scraping, bots ou ferramentas similares, para coletar, copiar, armazenar ou redistribuir" sem autorização prévia e expressa. A API dele não é documentada nem pública. Por isso o radar não lê o Meu Padrinho nem a api-vagas.
- As contagens vêm da página pública de estatísticas do próprio site (`/api/estatisticas/vagas`, janela de 30 dias: 13.708 vagas, 1.333 júnior) e do total de cada filtro de plataforma da tela de vagas. O total por plataforma não tem filtro de data, então o número de 30 dias foi estimado na proporção (1.333 júnior em 30 dias de 1.933 no total).

| Plataforma de origem | Vagas júnior em 30 dias (estimativa) | O radar já lê? | Caminho permitido para ler direto |
| --- | --- | --- | --- |
| LinkedIn (89% de tudo) | ~1.090 | Pelos alertas de vaga por e-mail e pelas Buscas rápidas | Não: o radar não acessa o LinkedIn por programa |
| Gupy | ~125 | Busca rápida (só link); alerta por e-mail sem leitor | Não há API pública documentada; o portal é um app que chama uma API interna |
| Sólides | ~60 | Não | Sem API documentada; o robots.txt libera as páginas, mas ler seria raspagem |
| Indeed | ~45 | Alertas por e-mail e busca rápida | Não: o robots.txt fecha o RSS (`/*?rss`) e as APIs |
| Inhire | ~5 | Não | Sem API documentada |
| Quickin, Greenhouse, Trampos | ~1 a 2 cada | Não | O Greenhouse tem API pública documentada (Job Board API), mas por empresa; não há lista geral |

### ProgramaThor e react-brasil

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| ProgramaThor pelo RSS público (`programathor.com.br/jobs.rss`), sem abrir a página da vaga | Ler o site | É o canal que o próprio site oferece; o robots.txt só fecha /admin/, /user/, /users/ e /company/. |
| Leitura do RSS com expressões regulares (`lerRss`), com CDATA e entidades | Uma biblioteca de XML | O feed tem cinco campos simples; uma dependência a mais não compensa. |
| A busca do ProgramaThor nunca é "completa" | Marcar como possivelmente encerradas as que saem do feed | O feed traz só as ~30 mais recentes: a vaga que sai foi empurrada por outras, não fechou. |
| Itens com mais de 60 dias são ignorados | Gravar todos (a coleta aceita até 90 dias) | O feed mantém anúncios antigos fixados, de meses ou anos atrás. |
| Título sem "Vaga:" e sem as hashtags; as hashtags viram tags, e a de nível soma com o nível do título | Só o título | "Desenvolvedor(a) Front-End Sênior #Pleno" existe; somar é o que a velrino já faz. Empresa fica vazia: a descrição é a apresentação da empresa, sem campo próprio. |
| O site `programathor` dos alertas por e-mail continua sem leitor | Ler também o e-mail | Com leitor, o mesmo id de fonte teria duas chaves diferentes (número do RSS e resumo do alerta) e repetiria vagas. |
| react-brasil/vagas com `criarFonteGitHub`, igual às outras | — | Escolhido no levantamento da etapa 4 (3 issues novas em 30 dias). |
| `buscarTexto` em `infra/http.ts`, com os mesmos erros de `buscarJson` | Repetir o `fetch` | `buscarJson` passou a usá-lo. |
| O trabalho continua na branch `fase-17-discord` | Uma branch nova | Ela já tem a fase 16 e o código do Discord que fica desligado. |

### Vários canais do Discord

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| `DISCORD_CANAL` aceita ids separados por vírgula, sem repetir | Uma variável por canal | Foi o pedido; um canal novo é só mais um id na mesma linha. |
| Um item que não é id (como `ID_DO_PLENO`, copiado do exemplo) fica de fora, é contado e o cartão avisa | Recusar o `.env` e não abrir o radar | Um texto de exemplo esquecido não deve derrubar o radar inteiro; o aviso mostra só a quantidade, não o texto. |
| Os canais são lidos um depois do outro; um canal com erro vira aviso e os outros seguem. A coleta só falha se todos falharem | Parar no primeiro erro | Um canal sem permissão não deve esconder as vagas do outro. Em sequência, para respeitar o limite de consultas do Discord. |
| A coleta continua a ser uma linha só ("discord"), com a soma; cada canal grava as vagas com a própria fonte, "Discord · nome do canal" | Uma linha de coleta por canal | A lista de leitores da coleta tem um id por leitor; a fonte de cada vaga já separa os canais nas telas. |
| O Discord continua ligado no `.env` deste computador, mas o padrão do `.env.example` segue `nao` e os passos ficam na seção "Opcional" do README | Ligar por padrão | Quem instala do zero não tem bot nem canal; o leitor ligado sem configuração só mostraria um cartão de passos. |
| Corrigido um erro de tipo no teste do ProgramaThor (commit anterior), que passou porque a saída da verificação foi cortada | — | Registro para a conferência: a partir daqui a verificação de tipos é lida inteira. |

## Pleno possível

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| "Pleno possível" leva -5 (`nivelPlenoPossivel`), igual ao pleno de entrada; o pleno comum continua com -13 | Mudar o pleno comum para -20 | O pedido falava em "-20 do pleno comum", mas o código nunca teve -20: era -15 e virou -13 quando os bônus passaram a somar 100. O -20 só estava escrito aqui, na decisão do pleno de entrada. Mudar para -20 baixaria a nota de todas as vagas de pleno sem pedido explícito. |
| Barram: 3 anos ou mais (`anosPedidos`, o menor número da faixa, já que é o que a vaga exige), liderança, arquitetura e inglês avançado ou fluente obrigatório. Como diferencial (frase opcional), não barram | Barrar só "inglês fluente" | Mais seguro: "avançado obrigatório" pesa igual na seleção. Qualquer "arquitetura" ou "architect" exigido barra, mesmo "arquitetura de microsserviços": prefere deixar de marcar uma vaga possível a marcar uma que não é. |
| Entra se nada barra e (a tecnologia central é foco no perfil, ou há frase de entrada: "pleno júnior", "júnior/pleno", "aceitamos júnior com experiência", "júnior avançado") | Exigir as duas coisas | Foi o pedido: cada uma é um sinal. A stack que não bate já tira pontos nos critérios de tecnologia. |
| O foco vem do perfil (habilidades com "foco"), não de uma lista fixa de React, TypeScript e Node | Lista fixa | O perfil já diz o foco e muda com ele. |
| Quando a vaga é pleno possível, a etiqueta vence o "Pleno de entrada"; sem os sinais, Pleno I e "pleno de entrada" continuam com -5, como antes | Exigir os sinais também do Pleno I | Não mudar o que já funcionava. |
| Coluna `Vaga.plenoPossivel` (migração `20261224170000_pleno_possivel`), recalculada com a nota; no contrato, padrão `false` | Calcular na tela pelos motivos | O filtro da fila e o limite do Top 10 precisam do campo no banco. O padrão cobre a fotografia da demonstração e pacotes de sincronização antigos. |
| No máximo 3 por dia no Top 10 (`MAXIMO_DE_PLENO_POSSIVEL`), contando as já escolhidas no dia | Sem limite | Foi o pedido: o Top 10 continua sendo de júnior. |
| Etiqueta "Pleno possível" (tom info) em `DetalhesDaVaga`, que aparece no cartão da fila, no Top 10 e no detalhe; filtro "Pleno possível" na fila | — | Um componente só para as três telas. |

## Gmail e alertas do LinkedIn neste computador (24/12/2026)

Estado conferido em `GET /api/gmail`: `credencial: false` (não existe `dados/gmail-credencial.json`), `contaConfigurada: false` (`GMAIL_CONTA` vazio no `.env`), `conectado: false`. O leitor está registrado na coleta (`FONTE_EMAIL`), mas `alertas.ler()` devolve null sem conexão, então a coleta pula os e-mails sem registrar falha. Sem e-mail real, não foi possível guardar amostra do LinkedIn nem ajustar o leitor; o formato continua o do e-mail fictício dos testes.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O passo a passo da primeira conexão do Gmail entrou no README ("Alertas por e-mail (Gmail)"), com só `gmail.readonly` | Deixar só os avisos do cartão | O README só explicava como levar a credencial para um segundo computador. |
| Os alertas do LinkedIn sugeridos são quatro buscas (desenvolvedor, react, node e full stack júnior), local Brasil, diários, por e-mail | Uma busca só | Foi o pedido; cada alerta do LinkedIn traz poucas vagas. |

## Alertas da Gupy por e-mail

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Leitor `lerAlertaGupy` escrito sem amostra real, a partir do formato comum dos alertas (título, empresa, local e o link da vaga), com e-mail fictício nos testes | Esperar uma amostra | Foi o pedido. O radar não acessa a Gupy, então não dá para conferir o formato; quando chegar um alerta real, `npm run gmail:amostras` guarda a amostra para ajustar. |
| A vaga só existe com o link de uma vaga da Gupy (`*.gupy.io/jobs/...`, `/job/`, `/vagas/`); sem bloco com título e empresa, o e-mail volta null e aparece como "não reconhecido" | Aceitar o primeiro link do e-mail | Mais seguro: e-mail de candidatura, de status ou de novidades não vira vaga. |
| O mesmo link no título e no botão conta uma vez; o link vai sem `utm_*` e `jobBoardSource` | — | O alerta repete o link; o rastreio muda de um e-mail para o outro. |
| A busca do Gmail continua por domínio (`gupy.io`), sem remetente fixo | Fixar um endereço | Não se sabe o remetente exato; um e-mail da Gupy que não seja alerta fica como "não reconhecido", sem efeito na fila. |
| As recomendações da Gupy são assinadas no portal, depois de uma busca com filtros; segundo o blog da Gupy (2022), chegam a cada duas semanas | — | Fonte: gupy.io/blog-do-emprego/recomendacoes-de-vagas. Pode ter mudado. |

## Greenhouse por empresa

Conferido em 24/12/2026 com `GET https://boards-api.greenhouse.io/v1/boards/{quadro}` (nome do quadro) e `/jobs` (vagas abertas), a [Job Board API](https://developers.greenhouse.io/job-board.html), pública e documentada.

| Empresa | Quadro | Entrou? | Por quê |
| --- | --- | --- | --- |
| RD Station | `rdstation` | Sim | Lista marca Greenhouse com o link do quadro; API responde "RD Station" (0 vagas abertas na conferência) |
| EBANX | `ebanx` | Sim | Link do quadro na lista; API responde "EBANX" (49 vagas) |
| Stone | `stone` | Sim | Link do quadro na lista; API responde "Stone - Linkedin" (209 vagas) |
| Wellhub | `gympass` | Sim | Link do quadro na lista (nome antigo, Gympass); API responde "Wellhub" (65 vagas) |
| VTEX | `vtex` | Sim | Link do quadro na lista; API responde "VTEX" (33 vagas) |
| Zup Innovation | `zupinnovation` | Sim | Link do quadro na lista; API responde "Zup Innovation" (0 vagas) |
| QuintoAndar | `quintoandar` | Sim | Lista marca Greenhouse; a API tem o quadro "Grupo QuintoAndar" (77 vagas) |
| iFood | — | Não | Lista marca Greenhouse e o site de carreiras cita o Greenhouse, mas não há quadro `ifood` e o nome do quadro não aparece no site: não confirmado |
| Exact Sales | `exactsales` | Não | A lista marca LinkedIn ("vagas antigas pediam Greenhouse") e o quadro está vazio |
| Empresas acompanhadas (`dados/empresas-acompanhadas.json`) | — | Não | As duas publicam na InHire e na Gupy |

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Um quadro por fonte (`greenhouse-<quadro>`), com a empresa fixa, e a lista em `packages/contratos/src/greenhouse.ts` | Uma fonte "greenhouse" só | A tela mostra "Greenhouse · VTEX"; uma empresa fora do ar não derruba as outras. |
| `GET /v1/boards/{quadro}/jobs?content=true`: a lista de vagas do quadro, com a descrição | Abrir a página de cada vaga | Uma consulta por empresa, sem tocar no site de candidatura. |
| A busca é "completa": a vaga que sai do quadro fica como possivelmente encerrada (com a trava de queda brusca da coleta) | Nunca encerrar | A API devolve todas as vagas abertas do quadro. |
| Não há filtro por país nem por área na fonte | Filtrar no Greenhouse | A nota já descarta o que não é desenvolvimento e trata o país; na conferência, 433 vagas, só 6 de entrada, nenhuma de desenvolvimento. |
| Não procurar outras empresas por tentativa de nome | Testar nomes de quadro para todas as 40 | Foi o pedido: só empresas das listas e confirmadas. |

## Meu Padrinho por e-mail (conferido em 24/12/2026)

Conferido só nas páginas públicas (a página inicial e o código que o navegador baixa para mostrá-la): o Meu Padrinho **não oferece alerta nem newsletter de vagas por e-mail**. Os alertas são pelo WhatsApp ("Alertas WhatsApp", em `/notificacoes`), só para assinantes Premium ("Usuários Premium recebem alertas em tempo real pelo WhatsApp"; a assinatura é em `/assine`, com pagamento via PIX). O e-mail aparece só no cadastro e no contato.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Nenhum leitor do Meu Padrinho e nenhum passo na lista da Juliane | Sugerir o Premium e ler o WhatsApp | Não há e-mail para ler; o radar não lê WhatsApp, e a assinatura é paga e decisão dela. Os termos proíbem coleta automática, então o site continua fora. Se um dia houver alerta por e-mail, o leitor espera uma amostra real. |

## Gmail conectado e o formato real dos alertas do LinkedIn (24/12/2026)

A credencial OAuth (App para computador) ficou em `dados/gmail-credencial.json`, fora do Git. O `.gitignore` passou a citar também `gmail-credencial.json`, para valer em qualquer pasta. A primeira coleta de e-mails leu 8 e-mails: 5 alertas do Indeed reconhecidos, 2 do LinkedIn reconhecidos e 1 do Indeed (`match.indeed.com`) não reconhecido. Os alertas do LinkedIn chegam encaminhados pelo iCloud com o remetente original (`linkedin.com`) no From, então a busca do Gmail não mudou. Não chegou alerta da Gupy.

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O leitor do LinkedIn aceita "Visualizar vaga:" e trata "Esta empresa está contratando" e "Candidate-se com …" como selos | — | O alerta real usa esse rótulo e esses selos. Sem isso, o rótulo virava o local, o selo virava a empresa e a empresa virava o título: as 19 vagas da primeira leitura saíram trocadas. Conferido na amostra real, que foi apagada depois; os testes usam um texto fictício no mesmo formato. |
| Comando `gmail:reler`: relê com o leitor atual os e-mails já lidos de um site, grava as vagas que faltavam e atualiza o registro do e-mail (`regravar`, com `update`) | Apagar os registros dos e-mails e as vagas erradas e coletar de novo | Não apaga nada do banco real. Relidos 4 e-mails do LinkedIn (os 2 de hoje e 2 de 22/12, que antes não eram reconhecidos): 38 vagas, 27 novas. |
| As 11 vagas gravadas errado (local "Visualizar vaga:") foram puladas pela API com o motivo "Lida errado do alerta do LinkedIn (formato novo); relida com o leitor corrigido" | Apagar | Já estavam em Descartadas, fora da fila e do Top 10. Pular tira da lista e dá para desfazer. |
| O alerta `match.indeed.com` continua não reconhecido | Escrever o leitor agora | Não fazia parte do pedido; fica para quando houver interesse, a partir de uma amostra. |

## Diagnóstico: "Alertas por e-mail: nada novo" (24/12/2026, 04h UTC)

- O Gmail está conectado (`credencial`, `contaConfigurada` e `conectado` verdadeiros) e a leitura roda em toda coleta (`email` nas últimas coletas, com sucesso).
- A busca do Gmail acha os alertas do LinkedIn: 5 e-mails em 120 dias, todos de `jobalerts-noreply@linkedin.com`, todos na busca do radar. O encaminhamento pelo iCloud mantém o remetente do LinkedIn no From, então a busca não mudou e não pega outros e-mails do iCloud.
- Os 5 foram lidos e reconhecidos (6 a 10 vagas cada). O "nada novo" foi a coleta das 04:07, que rodou quando os 4 e-mails anteriores já tinham sido lidos e antes de o alerta das 04:07 ser lido; ele entrou na coleta das 04:11, com 6 vagas.
- Os alertas do LinkedIn chegam duas vezes por dia. Nenhum alerta da Gupy chegou ainda.
- Nenhuma mudança de código: o leitor já estava no formato real (commit anterior). A amostra guardada para a conferência foi apagada.

## Filtros da fila (24/12/2026)

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Os filtros ficam no endereço e as abas levam os filtros junto (voltando à página 1) | Guardar só em memória | Recarregar, voltar e trocar de aba mantêm a busca, e o endereço vira favorito. |
| O navegador guarda os últimos filtros (`localStorage`, chave `radar:filtros-da-fila`) e eles voltam quando a fila abre sem filtro no endereço | Sempre restaurar | Um link com filtros vale mais que o guardado; sem armazenamento (navegação privada), nada quebra. Guarda só os nomes de filtro conhecidos. |
| Novo filtro **Nível** (júnior, pleno…) na API e na demonstração | — | Foi pedido; usa a lista de níveis já gravada em cada vaga. |
| "Local" é o filtro de país que já existia | Filtrar por cidade | A vaga não tem cidade estruturada em todas as fontes; o país tem. As cidades de interesse entram pela nota (item Curitiba e região). |
| A idade padrão (30 dias) não vira etiqueta | Mostrar sempre | É o estado sem filtro; só "Todas as datas" ou outra idade aparecem. |

## "Buscar vagas novas" sem quebrar a tela (24/12/2026)

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O resultado vira um aviso no canto (o mesmo dos "Desfazer"), com "Ver detalhes" abrindo um modal com uma linha por fonte | Ir direto para a tela Sistema | O modal não tira a pessoa da fila; o link para a tela Sistema fica dentro dele. |
| "Y fontes" conta só as fontes que trouxeram vaga nova; falhas e avisos entram na mesma frase | Contar todas as fontes consultadas | É o que interessa no resumo; o total aparece no detalhe. |
| Depois da busca, todas as consultas da tela são refeitas (`invalidateQueries()` sem filtro) | Listar as chaves (vagas, top, empresas…) | Não esquece nenhuma tela nova; o custo é um punhado de GETs locais. O Top 10 continua fixo no dia: ele só completa as vagas que faltam. |
| A falha da última busca continua lembrada numa linha curta embaixo do botão | Sumir depois de recarregar | Antes, a falha ficava visível até a próxima coleta; a linha mantém isso sem a lista longa. |
| O resultado fica num provedor do Layout | Dentro do botão | A coleta automática (próximo item) usa o mesmo aviso em qualquer tela. |

## Atualizar sozinho (24/12/2026)

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Dois grupos na coleta automática: "mensagens" (os leitores: e-mail, Telegram, Discord) a cada 30 minutos e "sites" (as fontes: GitHub, ProgramaThor, Greenhouse) a cada 3 horas | Um intervalo só | Foi o pedido. Os sites mudam devagar e as APIs públicas merecem poucas chamadas; os alertas chegam ao longo do dia. |
| Intervalos em minutos no `.env` (`COLETA_MENSAGENS_MINUTOS`, mínimo 5; `COLETA_SITES_MINUTOS`, mínimo 15; máximo 1440) | Horas, ou sem limite | Minutos cobrem os dois casos; o mínimo evita bater nas APIs públicas e no Gmail sem necessidade. Valor fora do limite para a API com o nome da variável, como as outras. |
| A API confere a cada minuto e conta as coletas pelo botão no intervalo; também lembra a última tentativa | Um `setInterval` por grupo | Um computador que dormiu coleta logo ao acordar. Um leitor desconectado não grava coleta e, sem a lembrança, seria chamado a cada minuto. |
| O site consulta `/api/coletas/ultimas` uma vez por minuto (o React Query para quando a aba fica escondida e confere ao voltar) e avisa só quando há vaga nova | Avisar a cada coleta; canal em tempo real (SSE) | Polling local é simples e barato; "nada novo" a cada 30 minutos viraria ruído. O que já estava feito quando a tela abriu não vira aviso. |
| Durante uma busca pelo botão, a conferência automática espera, e o aviso fica sem "Busca automática:" | — | Senão a mesma busca apareceria duas vezes. |
| O `.env.example` foi consertado: o fim da linha da `COLETA_AUTOMATICA` tinha ido parar na `PASTA_SINCRONIZACAO` | — | Quem copiasse o exemplo teria uma pasta de sincronização com nome errado. O `.env` real não tinha o problema. |

## Empresas: vagas abertas, Mili e Smurfit Westrock (24/12/2026)

Pesquisa feita só em páginas públicas:

- **Smurfit Westrock**: a página global de carreiras (`smurfitwestrock.com/careers/jobs`) lista os portais por país; o do Brasil é a Gupy (`westrock.gupy.io`). As Américas fora do Brasil usam o Avature, cujo `robots.txt` proíbe robôs nas páginas de busca de vagas. Não há RSS nem API pública documentada para o Brasil.
- **Mili**: o site `mili.com.br` recusou a leitura (403). Notícias de vagas de 2024 e 2025 dizem que a Mili publica na Gupy; o endereço da página dela na Gupy não foi conferido. Agregadores (BNE, Indeed, InfoJobs, Vagas.com) também aparecem, mas são sites de terceiros.
- A Gupy não tem RSS nem API pública para candidatos, e o radar não acessa a Gupy por programa. Então **nenhuma das duas é lida automaticamente**: as vagas chegam pelos alertas da Gupy por e-mail (o leitor já existe).

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| A seção "Vagas abertas" usa as vagas já gravadas no radar, sem buscar nada novo | Buscar a página de carreiras de cada empresa | Nenhum acesso novo a sites; respeita a regra de só RSS, API pública e e-mail. |
| Vaga aberta = não encerrada por você, não sumida da fonte e não repetida; descartadas e puladas contam | Só a fila | É a pergunta "a empresa tem vaga?", não "devo me candidatar?"; a nota aparece ao lado. |
| Até 10 vagas por empresa, com o total | Todas | Empresas do Greenhouse têm dezenas de vagas; o cartão ficaria enorme. |
| Nome da vaga casa com o da empresa se for igual ou começar com ele seguido de palavra ("Mili S/A") | Conter o nome em qualquer lugar | "Mili" dentro de outra palavra ou nome ("Milium") juntaria empresas diferentes. |
| Campos opcionais `outrosNomes` e `soTecnologia` no `empresas.json` | Regras fixas no código para as duas empresas | Serve para qualquer empresa e fica visível na lista editada à mão. |
| Filtro de tecnologia: no título, termos amplos (TI, sistemas, dev, dados, suporte com outro sinal…); na descrição, só termos claros (desenvolvedor, tecnologia da informação, linguagens) | Termos amplos também na descrição | "Dados" e "sistemas" aparecem em descrição de vaga de fábrica. |
| Link da Mili: a busca "mili" no portal da Gupy | Inventar o endereço `mili.gupy.io` | O endereço não foi conferido; a busca leva às vagas dela de qualquer forma. |

## Aviso quando abrir vaga (24/12/2026)

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| O aviso é a Notification API do navegador, disparada pelo site aberto | Service worker com push; e-mail ou mensagem | Push exigiria servidor de push externo; e-mail ou mensagem é proibido ("o radar nunca manda e-mail nem mensagens por você"). Com a coleta automática e o site aberto, o aviso chega em até um minuto depois da coleta. |
| "Vaga nova" = vaga de tecnologia que entrou no radar nos últimos 7 dias, em empresa com "Me avisar" | Desde a última visita | Simples de explicar e igual em todas as telas; o destaque some sozinho. |
| O navegador guarda os ids já avisados (`radar:vagas-avisadas`, até 500); na primeira vez, guarda os atuais sem avisar | Avisar tudo na primeira vez | Ligar o radar não dispara uma enxurrada de avisos do que já existia; essas ficam em destaque. Sem armazenamento (navegação privada), não avisa, para não repetir a cada recarga. |
| A permissão é pedida no clique que liga o "Me avisar" ou no botão "Permitir avisos" | Pedir ao abrir o site | Os navegadores só deixam pedir num clique, e pedir sem contexto costuma ser negado. |
| O filtro de tecnologia vale para o aviso de qualquer empresa marcada, não só as com `soTecnologia` | Avisar qualquer vaga | Foi pedido "vaga nova de tecnologia". |
| `meAvisar` no `empresas.json` é o começo; a escolha da tela vai para `dados/empresas-avisos.json` | Gravar no `empresas.json` | O `empresas.json` é versionado e editado à mão; a escolha é pessoal, como a lista acompanhada. |

## Curitiba e região (24/12/2026)

| Decisão | Alternativa | Motivo |
| --- | --- | --- |
| Campo novo `cidadesDeInteresse` no perfil, separado de `cidadesProximas` | Reaproveitar "Cidades em que você trabalharia sem se mudar" | São ideias diferentes: o perfil real já tinha as cidades próximas (sem Curitiba e Mafra), e Curitiba é interesse mesmo exigindo mudança. Misturar mudaria o aviso "Exige mudança". |
| Migração só aditiva, com a lista inicial como padrão da coluna (o perfil que já existia recebeu a lista) | Preencher pela tela | Foi pedido "começando com"; nada foi apagado. Aplicada no banco real com `migrate deploy`. |
| Bônus `cidadeDeInteresse` = +9, o mesmo do remoto que aceita o Brasil, e o motivo substitui a linha "Híbrido em …" | Um bônus maior | A vaga ou é remota ou não, então o teto continua 100 (o teste da soma usa o maior dos dois). Para a nota, híbrido em Curitiba vale o mesmo que remoto para o Brasil. |
| A cidade casa como palavra inteira, sem acento nem maiúscula, no campo local | Procurar na descrição | A descrição cita cidades de escritório e clientes; o local é o que a vaga diz. |
| Só com o modelo híbrido ou presencial informado | Também sem modelo | Foi pedido; sem modelo pode ser remoto. |
| Buscas rápidas de Curitiba: LinkedIn com `f_WT=1,3` (presencial e híbrido) e Indeed com `l=Curitiba, PR`, as duas dos últimos 7 dias | Últimas 24 horas | Numa cidade só, 24 horas costuma vir vazio. O Indeed não tem filtro público estável de híbrido; o local já tira as remotas de outros lugares. As buscas só abrem o link no navegador, como as outras. |
