import type { SituacaoDiscord } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot } from 'lucide-react';
import { useId } from 'react';
import { buscarSituacaoDiscord, relerDiscord } from '../api/discord';
import { mensagemDoErro } from './mensagemDoErro';
import { formatarData } from './rotulos';
import { Aviso } from './ui/Aviso';
import { Badge } from './ui/Badge';
import { Botao } from './ui/Botao';
import { Cartao } from './ui/Cartao';
import { Esqueleto } from './ui/Esqueleto';

const CHAVE = ['discord'];

export function CartaoDiscord() {
  const titulo = useId();
  const cliente = useQueryClient();
  const situacao = useQuery({ queryKey: CHAVE, queryFn: buscarSituacaoDiscord });
  const reler = useMutation({
    mutationFn: relerDiscord,
    onSuccess: async (dados) => {
      cliente.setQueryData(CHAVE, dados.situacao);
      // Vagas novas mudam a fila, o Top e os números das outras telas.
      if (dados.novas > 0) await cliente.invalidateQueries({ predicate: (consulta) => consulta.queryKey[0] !== CHAVE[0] });
    },
  });

  // O leitor do Discord é opcional e vem desligado: aí o cartão nem aparece.
  if (situacao.isSuccess && situacao.data.estado === 'desligado') return null;

  return (
    <Cartao como="section" aria-labelledby={titulo} className="mt-8">
      <h2 id={titulo} className="flex items-center gap-2 text-xl">
        <Bot aria-hidden="true" className="size-5 text-destaque" />
        Vagas do Discord
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        O radar lê, com um bot seu, só o canal de vagas configurado no .env, como o do Vaguinhas: na primeira vez, os últimos 7 dias;
        depois, só as mensagens novas, junto com a coleta. O bot só lê: nunca envia, apaga, reage nem entra em servidor.
      </p>

      <div aria-live="polite" className="mt-4 grid gap-3">
        {situacao.isPending && <Esqueleto rotulo="Verificando o Discord..." forma="linhas" quantidade={1} />}
        {situacao.isError && <Aviso tom="perigo">{mensagemDoErro(situacao.error)}</Aviso>}
      </div>

      {situacao.isSuccess && situacao.data.estado === 'sem_configuracao' && <Passos />}

      {situacao.isSuccess && situacao.data.estado === 'configurado' && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Badge tom="sucesso">Configurado</Badge>
            <span className="font-medium wrap-anywhere">{situacao.data.canal ? `#${situacao.data.canal}` : `Canal ${situacao.data.canalId ?? ''}`}</span>
            <Botao
              variante="secundario"
              aria-disabled={reler.isPending}
              onClick={() => {
                if (!reler.isPending) reler.mutate();
              }}
            >
              {reler.isPending ? 'Relendo...' : 'Reler últimos 30 dias'}
            </Botao>
          </div>
          <Atividade situacao={situacao.data} />
          <div aria-live="polite" className="mt-3 grid gap-2">
            {reler.isError && <Aviso tom="perigo">{mensagemDoErro(reler.error)}</Aviso>}
            {reler.isSuccess && (
              <Aviso tom="sucesso">
                Reli {reler.data.mensagens} {reler.data.mensagens === 1 ? 'mensagem' : 'mensagens'}: {reler.data.vagas}{' '}
                {reler.data.vagas === 1 ? 'vaga' : 'vagas'}, {reler.data.novas} {reler.data.novas === 1 ? 'nova' : 'novas'} na fila.
              </Aviso>
            )}
            {reler.data?.aviso && <Aviso tom="alerta">{reler.data.aviso}</Aviso>}
          </div>
        </>
      )}
    </Cartao>
  );
}

function Atividade({ situacao }: { situacao: SituacaoDiscord }) {
  const { lidoEm, mensagensLidas, vagasEncontradas, mensagens30Dias: quantas, ultimaMensagemEm: ultima } = situacao;
  return (
    <div className="mt-3 grid gap-1 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        {quantas === null ? (
          <span className="text-texto-suave">A atividade aparece depois da primeira leitura.</span>
        ) : (
          <>
            {quantas === 0 && <Badge tom="alerta">Parado</Badge>}
            <span>
              {quantas} {quantas === 1 ? 'mensagem' : 'mensagens'} nos últimos 30 dias
              {ultima ? ` · última em ${formatarData(ultima)}` : ' · nenhuma mensagem no canal'}
            </span>
          </>
        )}
      </p>
      <p className="text-texto-suave">
        {lidoEm
          ? `Última leitura em ${formatarData(lidoEm)}: ${mensagensLidas} ${mensagensLidas === 1 ? 'mensagem' : 'mensagens'}, ${vagasEncontradas} ${vagasEncontradas === 1 ? 'vaga' : 'vagas'} até agora.`
          : 'Nenhuma leitura ainda. Ela acontece junto com "Buscar vagas novas" e com a coleta automática, ou no "Reler".'}
      </p>
    </div>
  );
}

function Passos() {
  return (
    <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm">
      <li>
        Crie um bot seu no{' '}
        <a href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer" className="font-medium text-destaque underline underline-offset-4">
          Discord Developer Portal<span className="sr-only"> (nova aba)</span>
        </a>
        , ligue o <strong>Message Content Intent</strong> e copie o token. O passo a passo está no README, em "Vagas do Discord".
      </li>
      <li>Convide o bot para o seu servidor só com "Ver canal" e "Ler histórico de mensagens".</li>
      <li>
        No <code>.env</code>, preencha <code>DISCORD_TOKEN</code> e <code>DISCORD_CANAL</code> (botão direito no canal, "Copiar ID") e
        reinicie o radar.
      </li>
    </ol>
  );
}
