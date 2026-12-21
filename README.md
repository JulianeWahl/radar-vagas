# Radar de Vagas

Sistema pessoal que reúne vagas júnior de desenvolvimento, dá uma nota para cada uma, prepara as respostas da candidatura e guarda o histórico. Nada é enviado sem autorização.

Em construção. Pronto até agora: a base, a coleta de vagas em repositórios do GitHub, a nota de 0 a 100 com motivos, a fila de vagas, a tela "Adicionar vaga", o perfil e as respostas prontas para cada vaga.

## Como rodar

Você precisa do [Node.js 24](https://nodejs.org) (24.11 ou mais novo) e do [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto.

1. Copie `.env.example` para `.env` e troque a senha nas duas linhas em que ela aparece.
2. Instale e suba tudo:

   ```
   npm install
   npm run dev
   ```

3. Abra <http://127.0.0.1:5173>.

`Ctrl+C` encerra a API e o site. O banco continua no Docker; para pará-lo, use `npm run banco:parar`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o banco, aplica as migrações e inicia API e site |
| `npm run lint` | Procura problemas no código |
| `npm run typecheck` | Confere os tipos |
| `npm test` | Roda os testes, sem precisar do banco |
| `npm run test:banco` | Testa a gravação em um banco separado (`radar_vagas_teste`) |
| `npm run migracao -w @radar/api` | Cria uma migração depois de mudar o `schema.prisma` |

## Coletar vagas

Na tela inicial, clique em "Buscar vagas novas". As fontes são issues abertas de quatro repositórios: frontendbr/vagas, backend-br/vagas, pydevbr/vagas e velrino/jobs. Só o GitHub é consultado, nunca o site da vaga.

Se uma fonte falhar, as outras continuam, e a tela mostra qual falhou.

## Perfil e nota

A nota compara a vaga com o seu perfil. Para testar com dados fictícios:

```
npm run perfil:demo
```

Para usar o seu, preencha a tela "Perfil". Ele fica só no banco local. Os currículos enviados ali são copiados para `dados/curriculos/`, que não entra no Git.

Os pesos ficam em `apps/api/src/dominio/pesos.ts`. As notas são recalculadas quando a API reinicia, depois de cada coleta e ao salvar o perfil.

## Respostas

Abra uma vaga pela fila para ver a descrição, o currículo sugerido e as respostas, em português ou inglês. Elas usam só o que está no perfil: o que falta aparece como "Você precisa preencher". O que você editar vale só para aquela vaga.

## Candidaturas

No fim das respostas, escolha o currículo e clique em **Autorizar candidatura**. Nada é enviado: o radar guarda uma cópia da vaga, das respostas e de qual currículo você usou, e abre a página da candidatura, com um botão para copiar cada resposta. Depois de enviar pelo site da empresa, clique em **Marcar como enviada**.

Cada mudança de status entra na linha do tempo com a data. Quando uma candidatura enviada, respondida, em teste ou em entrevista passa 7 dias sem novidade, a lista avisa que é hora de cobrar. Registrar a cobrança recomeça a contagem.

## Quem me respondeu?

Cole a mensagem que chegou, ou só o nome da empresa. O radar compara a empresa, o domínio do e-mail, o link, o cargo e as datas com as suas candidaturas e mostra até 3, com o motivo de cada uma. Só abre as respostas sozinho quando uma se destaca. Se a mensagem pedir dinheiro, dados bancários ou foto de documento, aparece um alerta de golpe. O texto colado não é guardado.

## Empresas para acompanhar

A tela **Empresas** lista as páginas de carreiras que não entram na coleta. Para mudar a lista, edite `empresas.json` na raiz do projeto: a tela mostra o item e o campo se algo estiver errado.

As escolhas técnicas estão em [docs/DECISOES.md](docs/DECISOES.md).
