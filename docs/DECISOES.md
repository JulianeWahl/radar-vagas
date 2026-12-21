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
