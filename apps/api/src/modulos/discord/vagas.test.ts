import { describe, expect, it } from 'vitest';
import { mensagemDeTexto, mensagemDoVaguinhas } from './exemplos';
import { semConteudo, vagasDaMensagemDoDiscord } from './vagas';

describe('vagasDaMensagemDoDiscord', () => {
  it('lê a mensagem do Vaguinhas: título, empresa, nível, tecnologias, modelo, local e o link da vaga como chave', () => {
    const [vaga] = vagasDaMensagemDoDiscord(mensagemDoVaguinhas());
    expect(vaga).toMatchObject({
      idExterno: 'https://vagas.exemplo.test/jobs/42',
      url: 'https://vagas.exemplo.test/jobs/42',
      urlCandidatura: 'https://vagas.exemplo.test/jobs/42',
      titulo: 'Desenvolvedora Front-end Júnior',
      empresa: 'Loja Exemplo',
      local: 'Brasil',
      modelo: 'remoto',
      niveis: ['junior'],
      tags: ['React', 'TypeScript', 'Git'],
      resumida: true,
      publicadaEm: new Date('2026-12-23T12:00:00Z'),
    });
    expect(vaga?.descricao).toContain('Nível: Júnior');
    expect(vaga?.descricao).toContain('Salário: R$ 3.500');
    // Sem os emojis do Discord e sem o rodapé do bot.
    expect(vaga?.descricao).not.toMatch(/<:|vaguinhas/);
  });

  it('a mesma vaga postada de novo, com outro rastreio no link, tem a mesma chave', () => {
    const outra = mensagemDoVaguinhas({ id: '1330000000000000099', linkDaVaga: 'https://vagas.exemplo.test/jobs/42?utm_source=outro' });
    expect(vagasDaMensagemDoDiscord(outra)[0]?.idExterno).toBe(vagasDaMensagemDoDiscord(mensagemDoVaguinhas())[0]?.idExterno);
  });

  it('lê modelo híbrido e nível pelo campo, mesmo com título sem nível', () => {
    const [vaga] = vagasDaMensagemDoDiscord(mensagemDoVaguinhas({ titulo: 'Pessoa Desenvolvedora Node.js', modelo: 'híbrido', local: 'Recife, PE' }));
    expect(vaga).toMatchObject({ modelo: 'hibrido', niveis: ['junior'], local: 'Recife, PE' });
  });

  it('também lê o formato antigo, com embed', () => {
    const [vaga] = vagasDaMensagemDoDiscord({
      ...mensagemDeTexto('1330000000000000005', ''),
      embeds: [{ title: 'Dev React Jr', description: 'Remoto.', url: 'https://vagas.exemplo.test/jobs/7', fields: [{ name: 'Nível', value: 'Júnior' }] }],
    });
    expect(vaga).toMatchObject({ titulo: 'Dev React Jr', idExterno: 'https://vagas.exemplo.test/jobs/7', niveis: ['junior'] });
  });

  it('mensagem de alguém, em texto, vira vaga só se tiver link', () => {
    const comLink = 'Vaga: Desenvolvedora Front-end Júnior\nRemoto, CLT. Requisitos: React.\nhttps://vagas.exemplo.test/jobs/8';
    expect(vagasDaMensagemDoDiscord(mensagemDeTexto('1', comLink))).toEqual([expect.objectContaining({ idExterno: 'https://vagas.exemplo.test/jobs/8' })]);
    expect(vagasDaMensagemDoDiscord(mensagemDeTexto('2', 'Vaga: Dev Front Jr\nRemoto, CLT. Requisitos: React.'))).toEqual([]);
    expect(vagasDaMensagemDoDiscord(mensagemDeTexto('3', 'Bom dia, pessoal!'))).toEqual([]);
  });

  it('reconhece a mensagem que chegou vazia, sem o Message Content Intent', () => {
    expect(semConteudo(mensagemDeTexto('4', ''))).toBe(true);
    expect(vagasDaMensagemDoDiscord(mensagemDeTexto('4', ''))).toEqual([]);
    expect(semConteudo(mensagemDoVaguinhas())).toBe(false);
  });
});
