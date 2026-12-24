// Mensagens fictícias com a estrutura das do Vaguinhas (Components V2): um container com "# título",
// a descrição, as linhas de nível, tecnologias, modelo e local, e os botões "Link da vaga" e "Empresa".
// Nenhuma vaga, empresa ou link verdadeiro.
import type { MensagemDoDiscord } from './cliente';

type Opcoes = {
  id?: string;
  timestamp?: string;
  titulo?: string;
  nivel?: string;
  tecnologias?: string;
  modelo?: string;
  local?: string;
  linkDaVaga?: string;
  empresa?: string;
};

export function mensagemDoVaguinhas(opcoes: Opcoes = {}): MensagemDoDiscord {
  const {
    id = '1330000000000000001',
    timestamp = '2026-12-23T12:00:00.000000+00:00',
    titulo = 'Desenvolvedora Front-end Júnior',
    nivel = 'Júnior',
    tecnologias = 'React, TypeScript, Git.',
    modelo = 'Remoto',
    local = 'Brasil',
    linkDaVaga = 'https://vagas.exemplo.test/jobs/42?utm_source=vaguinhas',
    empresa = 'Loja Exemplo',
  } = opcoes;
  return {
    id,
    timestamp,
    content: '',
    embeds: [],
    components: [
      {
        type: 17,
        components: [
          {
            type: 9,
            components: [
              { type: 10, content: `# ${titulo}` },
              { type: 10, content: 'Time de produto digital procura pessoa júnior para evoluir o site da loja.' },
            ],
            accessory: { type: 11 },
          },
          { type: 14 },
          { type: 10, content: `<:nivel:1000000000000000001> **Nível:** ${nivel}` },
          { type: 10, content: `<:tecnologias:1000000000000000002> **Tecnologias:** ${tecnologias}` },
          { type: 10, content: '<:requisitos:1000000000000000003> **Requisitos desejáveis:** Testes automatizados, Acessibilidade.' },
          { type: 10, content: '<:salario:1000000000000000004> **Salário:** R$ 3.500' },
          { type: 10, content: `<:modelo:1000000000000000005> **Modelo:** ${modelo}` },
          { type: 10, content: `<:local:1000000000000000006> **Local:** ${local}` },
          { type: 10, content: '-# Saiba mais sobre o **vaguinhas** [aqui](https://vaguinhas.exemplo.test/)!' },
        ],
      },
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: 'Link da vaga', url: linkDaVaga },
          { type: 2, style: 5, label: `Empresa ${empresa}`, url: 'https://empresa.exemplo.test/' },
        ],
      },
    ],
  };
}

export function mensagemDeTexto(id: string, content: string): MensagemDoDiscord {
  return { id, timestamp: '2026-12-23T12:00:00.000000+00:00', content, embeds: [], components: [] };
}
