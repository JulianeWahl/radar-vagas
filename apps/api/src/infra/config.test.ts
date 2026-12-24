import { describe, expect, it } from 'vitest';
import { lerConfig } from './config';

describe('lerConfig', () => {
  it('usa a porta 3333 quando ela não é informada', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url })).toEqual({ urlBanco: url, porta: 3333, portaSite: 5173, contaGmail: null, coletaAutomatica: true, minutosMensagens: 30, minutosSites: 180, gruposIniciaisTelegram: [], discordLigado: false, discord: null, pastaDados: expect.stringMatching(/dados$/) as string, arquivoEmpresas: expect.stringMatching(/empresas\.json$/) as string, pastaSincronizacao: null });
  });

  it('o Discord precisa do token e do canal; vazio vale como não informado; o erro não mostra o token', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    const token = `${'a'.repeat(24)}.${'b'.repeat(6)}.${'c'.repeat(38)}`;
    expect(lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: 'sim', DISCORD_TOKEN: token, DISCORD_CANAL: '1200000000000000000' }).discord).toEqual({ token, canais: ['1200000000000000000'], ignorados: 0 });
    expect(lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: 'sim', DISCORD_TOKEN: token, DISCORD_CANAL: ' 1200000000000000000, 1300000000000000000 ,1200000000000000000,ID_DO_PLENO,' }).discord).toEqual({
      token,
      canais: ['1200000000000000000', '1300000000000000000'],
      ignorados: 1,
    });
    expect(lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: 'sim', DISCORD_TOKEN: token, DISCORD_CANAL: 'ID_DO_PLENO' }).discord).toBeNull();
    expect(lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: 'sim', DISCORD_TOKEN: token, DISCORD_CANAL: '' }).discord).toBeNull();
    expect(() => lerConfig({ DATABASE_URL: url, DISCORD_TOKEN: 'curto demais' })).toThrow(/DISCORD_TOKEN/);
    expect(() => lerConfig({ DATABASE_URL: url, DISCORD_TOKEN: 'curto demais' })).not.toThrow(/curto demais/);
  });

  it('o Discord fica desligado sem DISCORD_LIGADO=sim, mesmo com token e canal', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    const token = `${'a'.repeat(24)}.${'b'.repeat(6)}.${'c'.repeat(38)}`;
    for (const ligado of [undefined, '', 'nao']) {
      expect(lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: ligado, DISCORD_TOKEN: token, DISCORD_CANAL: '1200000000000000000' })).toMatchObject({ discordLigado: false, discord: null });
    }
    expect(() => lerConfig({ DATABASE_URL: url, DISCORD_LIGADO: 'talvez' })).toThrow(/DISCORD_LIGADO/);
  });

  it('aceita outras portas para a API e o site', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5433/demo';
    expect(lerConfig({ DATABASE_URL: url, PORTA_API: '3400', PORTA_SITE: '5180' })).toMatchObject({ porta: 3400, portaSite: 5180 });
  });

  it('lê a conta do Gmail e trata vazio como não informado', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, GMAIL_CONTA: 'ana.alertas@example.com' }).contaGmail).toBe('ana.alertas@example.com');
    expect(lerConfig({ DATABASE_URL: url, GMAIL_CONTA: '' }).contaGmail).toBeNull();
    expect(() => lerConfig({ DATABASE_URL: url, GMAIL_CONTA: 'sem-arroba' })).toThrow(/GMAIL_CONTA/);
  });

  it('coleta automática ligada, a menos que COLETA_AUTOMATICA seja nao', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: '' }).coletaAutomatica).toBe(true);
    expect(lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: 'nao' }).coletaAutomatica).toBe(false);
  });

  it('os intervalos da coleta automática vêm do .env, com padrão e limites', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, COLETA_MENSAGENS_MINUTOS: '15', COLETA_SITES_MINUTOS: '' })).toMatchObject({ minutosMensagens: 15, minutosSites: 180 });
    expect(() => lerConfig({ DATABASE_URL: url, COLETA_MENSAGENS_MINUTOS: '1' })).toThrow(/COLETA_MENSAGENS_MINUTOS/);
    expect(() => lerConfig({ DATABASE_URL: url, COLETA_SITES_MINUTOS: 'muito' })).toThrow(/COLETA_SITES_MINUTOS/);
    expect(() => lerConfig({ DATABASE_URL: url, COLETA_AUTOMATICA: 'talvez' })).toThrow(/COLETA_AUTOMATICA/);
  });

  it('PASTA_DADOS troca a pasta de dados, para a demonstração não usar a sua', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, PASTA_DADOS: '' }).pastaDados).toMatch(/dados$/);
    expect(lerConfig({ DATABASE_URL: url, PASTA_DADOS: 'C:/temporario/dados-demo' }).pastaDados).toMatch(/dados-demo$/);
  });

  it('lê os grupos iniciais do Telegram, separados por ponto e vírgula', () => {
    const url = 'postgresql://ana:segredo@127.0.0.1:5432/demo';
    expect(lerConfig({ DATABASE_URL: url, TELEGRAM_GRUPOS_INICIAIS: ' Vagas Fictícias ; Outro Grupo;; ' }).gruposIniciaisTelegram).toEqual(['Vagas Fictícias', 'Outro Grupo']);
  });

  it('diz qual variável falta', () => {
    expect(() => lerConfig({})).toThrow(/DATABASE_URL/);
  });

  it('não mostra o valor inválido, que pode conter a senha', () => {
    let mensagem = '';
    try {
      lerConfig({ DATABASE_URL: 'mysql://ana:segredo@host/db' });
    } catch (erro) {
      mensagem = String(erro);
    }
    expect(mensagem).toContain('DATABASE_URL');
    expect(mensagem).not.toContain('segredo');
  });
});
