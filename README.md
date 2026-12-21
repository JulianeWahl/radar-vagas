# Radar de Vagas

Sistema pessoal que reúne vagas júnior de desenvolvimento, dá uma nota para cada uma, prepara as respostas da candidatura e guarda o histórico. Nada é enviado sem autorização.

Em construção. Pronto até agora: a base do projeto (Fase 1).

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

As escolhas técnicas estão em [docs/DECISOES.md](docs/DECISOES.md).
