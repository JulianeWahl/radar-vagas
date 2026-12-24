import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { esquemaCandidatura, esquemaListaCandidaturas, esquemaListaVagas, esquemaTop, esquemaVaga } from '@radar/contratos';
import { beforeEach, describe, expect, it } from 'vitest';
import { ErroDemo, recomecar, responder } from './servidor';

beforeEach(() => recomecar());

const top = () => esquemaTop.parse(responder('GET', '/api/top', {}));
const fila = () => esquemaListaVagas.parse(responder('GET', '/api/vagas?lista=fila&dias=todas', {}));

describe('foto da demonstração', () => {
  const bruta = readFileSync(resolve(import.meta.dirname, 'fotografia.json'), 'utf8');

  it('é da Juliane Demo, e todo link é de domínio fictício, inclusive o das empresas', () => {
    expect(JSON.parse(bruta)).toMatchObject({
      perfil: { nome: 'Juliane Demo', email: 'juliane.demo@example.com' },
    });
    const links = bruta.match(/https?:\/\/[^"\s)\\]+/g) ?? [];
    const fora = links.filter(
      (link) => !/^https?:\/\/([\w-]+\.)*(example\.(com|org|net)|exemplo\.test)(\/|$)/.test(link)
    );
    expect(fora).toEqual([]);
  });

  it('traz as datas para perto de hoje', () => {
    recomecar(new Date('2030-06-15T12:00:00Z'));
    const datas = fila()
      .itens.map((v) => v.publicadaEm ?? v.criadaEm)
      .sort();
    expect(datas.at(-1)?.slice(0, 7)).toBe('2030-06');
    expect(datas.every((data) => data <= '2030-06-16')).toBe(true);
  });
});

describe('servidor da demonstração', () => {
  it('Top 10 cheio, com uma vaga por empresa', () => {
    const { vagas } = top();
    expect(vagas).toHaveLength(10);
    expect(new Set(vagas.map((v) => v.grupo)).size).toBe(10);
    expect(vagas.every((v) => (v.nota ?? 0) >= 60)).toBe(true);
  });

  it('pular tira a vaga da fila, e recomeçar volta ao estado da foto', () => {
    const primeira = top().vagas[0];
    if (!primeira) throw new Error('sem vagas');
    responder('POST', `/api/vagas/${primeira.id}/pular`, {
      motivo: 'Fora do meu foco',
    });
    expect(top().vagas.map((v) => v.id)).not.toContain(primeira.id);
    recomecar();
    expect(top().vagas.map((v) => v.id)).toContain(primeira.id);
  });

  it('vaga encerrada sai do Top 10 e da fila, vai para Encerradas, e desfazer devolve', () => {
    const primeira = top().vagas[0];
    if (!primeira) throw new Error('sem vagas');
    responder('POST', `/api/vagas/${primeira.id}/encerrar`, {});
    expect(top().vagas.map((v) => v.id)).not.toContain(primeira.id);
    expect(fila().totais.encerradas).toBe(1);
    responder('POST', `/api/vagas/${primeira.id}/desfazer-encerramento`, {});
    expect(top().vagas.map((v) => v.id)).toContain(primeira.id);
  });

  it('vaga encerrada com candidatura enviada deixa a candidatura como Encerrada, mas a em entrevista não muda', () => {
    const lista = esquemaListaCandidaturas.parse(responder('GET', '/api/candidaturas', {})).itens;
    const enviada = lista.find((c) => c.status === 'enviada');
    const entrevista = lista.find((c) => c.status === 'entrevista');
    if (!enviada || !entrevista) throw new Error('a foto mudou');
    expect(esquemaVaga.parse(responder('POST', `/api/vagas/${enviada.vagaId}/encerrar`, {})).candidaturaStatus).toBe('encerrada');
    expect(esquemaCandidatura.parse(responder('GET', `/api/candidaturas/${enviada.id}`, {})).eventos.at(-1)).toMatchObject({
      deStatus: 'enviada',
      paraStatus: 'encerrada',
    });
    expect(() => responder('POST', `/api/vagas/${entrevista.vagaId}/encerrar`, {})).toThrow(ErroDemo);
  });

  it('autorizar cria a candidatura com as respostas e tira a vaga do Top', () => {
    const primeira = top().vagas[0];
    if (!primeira) throw new Error('sem vagas');
    const antes = esquemaListaCandidaturas.parse(responder('GET', '/api/candidaturas', {})).itens.length;
    const candidatura = esquemaCandidatura.parse(
      responder('POST', `/api/vagas/${primeira.id}/autorizar`, {
        idioma: 'pt',
        curriculoId: 1,
      }),
    );
    expect(candidatura).toMatchObject({
      status: 'autorizada',
      cargo: primeira.titulo,
    });
    expect(candidatura.respostas.respostas.length).toBeGreaterThan(0);
    expect(esquemaListaCandidaturas.parse(responder('GET', '/api/candidaturas', {})).itens).toHaveLength(antes + 1);
    expect(esquemaVaga.parse(responder('GET', `/api/vagas/${primeira.id}`, {})).situacao).toBe('autorizada');
    expect(() =>
      responder('POST', `/api/vagas/${primeira.id}/autorizar`, {
        idioma: 'pt',
        curriculoId: 1,
      }),
    ).toThrow(ErroDemo);
  });

  it('valida como a API: link javascript: é recusado', () => {
    try {
      responder('POST', '/api/analisar/salvar', {
        titulo: 'Dev',
        empresa: null,
        local: null,
        link: 'javascript:alert(1)',
        descricao: 'x',
      });
      expect.unreachable();
    } catch (erro) {
      expect(erro).toMatchObject({ status: 400, codigo: 'DADOS_INVALIDOS' });
    }
  });

  it('analisa texto com a mesma nota e o alerta de golpe, sem salvar', () => {
    const total = fila().total;
    const analise = responder('POST', '/api/analisar', {
      texto: 'Vaga: Desenvolvedora Front-end Júnior\nEmpresa: Loja Fictícia\nRemoto. Requisitos: React e Git.\nMandem o CPF no privado.',
    });
    expect(JSON.stringify(analise)).toContain('Pode ser golpe');
    expect(fila().total).toBe(total);
  });

  it('Gmail, coleta, OCR e currículo ficam desligados, com explicação', () => {
    for (const [metodo, caminho] of [
      ['POST', '/api/coletas'],
      ['POST', '/api/analisar/imagem'],
      ['POST', '/api/curriculos'],
      ['GET', '/api/gmail'],
      ['GET', '/api/telegram'],
    ]) {
      expect(() => responder(metodo ?? '', caminho ?? '', {})).toThrow(/desligad/);
    }
  });

  it('a saída é uma cópia: mexer nela não muda o estado', () => {
    const vaga = esquemaVaga.parse(responder('GET', `/api/vagas/${top().vagas[0]?.id}`, {}));
    vaga.titulo = 'Mudado por fora';
    expect(esquemaVaga.parse(responder('GET', `/api/vagas/${vaga.id}`, {})).titulo).not.toBe('Mudado por fora');
  });
});
