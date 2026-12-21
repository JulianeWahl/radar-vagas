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

As escolhas técnicas estão em [docs/DECISOES.md](docs/DECISOES.md).
