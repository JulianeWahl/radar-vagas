import type { GrupoTelegram, SituacaoTelegram } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessagesSquare } from 'lucide-react';
import { useId, useState, type SyntheticEvent } from 'react';
import { atualizarGruposTelegram, buscarSituacaoTelegram, desconectarTelegram, escolherGruposTelegram, relerGrupoTelegram } from '../api/telegram';
import { mensagemDoErro } from './mensagemDoErro';
import { formatarData } from './rotulos';
import { Aviso } from './ui/Aviso';
import { Badge } from './ui/Badge';
import { Botao } from './ui/Botao';
import { estiloDeEntrada } from './ui/Campo';
import { Cartao } from './ui/Cartao';
import { Esqueleto } from './ui/Esqueleto';

const CHAVE = ['telegram'];

export function CartaoTelegram() {
  const titulo = useId();
  const cliente = useQueryClient();
  const situacao = useQuery({ queryKey: CHAVE, queryFn: buscarSituacaoTelegram });
  const guardar = (dados: SituacaoTelegram) => cliente.setQueryData(CHAVE, dados);
  const atualizar = useMutation({ mutationFn: atualizarGruposTelegram, onSuccess: guardar });
  const desconectar = useMutation({ mutationFn: desconectarTelegram, onSuccess: guardar });
  const [salvos, setSalvos] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  return (
    <Cartao como="section" aria-labelledby={titulo} className="mt-8">
      <h2 id={titulo} className="flex items-center gap-2 text-xl">
        <MessagesSquare aria-hidden="true" className="size-5 text-destaque" />
        Grupos do Telegram
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        O radar lê, com a sua conta, só os grupos que você escolher: na primeira vez, os últimos 30 dias; depois, só as mensagens
        novas. Ele nunca envia, responde, entra nem sai de grupo. O que parece vaga entra na fila com nota parcial.
      </p>

      <div aria-live="polite" className="mt-4 grid gap-3">
        {situacao.isPending && <Esqueleto rotulo="Verificando o Telegram..." forma="linhas" quantidade={1} />}
        {situacao.isError && <Aviso tom="perigo">{mensagemDoErro(situacao.error)}</Aviso>}
        {atualizar.isError && <Aviso tom="perigo">{mensagemDoErro(atualizar.error)}</Aviso>}
        {desconectar.isError && <Aviso tom="perigo">{mensagemDoErro(desconectar.error)}</Aviso>}
        {salvos && <Aviso tom="sucesso">Grupos salvos. A próxima leitura usa esta escolha.</Aviso>}
        {desconectar.data?.encerradaNoTelegram === true && (
          <Aviso tom="sucesso">Telegram desconectado. A sessão foi encerrada no Telegram e o arquivo dela foi apagado deste computador.</Aviso>
        )}
        {desconectar.data?.encerradaNoTelegram === false && (
          <Aviso tom="alerta">
            Apaguei o arquivo da sessão deste computador, mas não consegui encerrar a sessão no Telegram. No app do Telegram, abra
            Configurações, Dispositivos, e encerre a sessão do radar.
          </Aviso>
        )}
      </div>

      {situacao.isSuccess && situacao.data.estado !== 'conectado' && <Passos semChaves={situacao.data.estado === 'sem_chaves'} />}

      {situacao.isSuccess && situacao.data.estado === 'conectado' && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Badge tom="sucesso">Conectado</Badge>
            <Botao
              variante="secundario"
              aria-disabled={atualizar.isPending}
              onClick={() => {
                if (!atualizar.isPending) atualizar.mutate();
              }}
            >
              {atualizar.isPending ? 'Buscando os grupos...' : 'Atualizar lista'}
            </Botao>
            <Botao variante="fantasma" aria-expanded={confirmando} onClick={() => setConfirmando((aberto) => !aberto)}>
              Desconectar Telegram
            </Botao>
          </div>
          {confirmando && (
            <div className="mt-3 rounded-campo border border-perigo p-4">
              <p>
                A sessão dá acesso total à sua conta, não só leitura. Desconectar encerra a sessão do radar no Telegram e apaga o
                arquivo dela deste computador. Para voltar a ler os grupos, rode <code>npm run telegram:entrar</code> de novo.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Botao
                  variante="perigo"
                  aria-disabled={desconectar.isPending}
                  onClick={() => {
                    if (!desconectar.isPending) desconectar.mutate(undefined, { onSettled: () => setConfirmando(false) });
                  }}
                >
                  {desconectar.isPending ? 'Desconectando...' : 'Sim, desconectar'}
                </Botao>
                <Botao variante="fantasma" onClick={() => setConfirmando(false)}>
                  Cancelar
                </Botao>
              </div>
            </div>
          )}
          <p className="mt-3 text-sm">
            {situacao.data.ultimaLeitura
              ? `Última leitura em ${formatarData(situacao.data.ultimaLeitura)}.`
              : 'Nenhuma leitura ainda. Ela acontece junto com "Buscar vagas novas" e com a coleta automática.'}
          </p>
          {/* A chave recria a lista quando os grupos mudam, para as caixas voltarem ao que está salvo. */}
          <EscolhaDeGrupos key={situacao.data.grupos.map((g) => `${g.id}${g.escolhido ? '+' : ''}`).join()} grupos={situacao.data.grupos}
            aoSalvar={(dados) => {
              guardar(dados);
              setSalvos(true);
            }}
            aoMudar={() => setSalvos(false)}
            aoReler={guardar}
          />
        </>
      )}
    </Cartao>
  );
}

function Passos({ semChaves }: { semChaves: boolean }) {
  return (
    <ol className="mt-4 grid list-decimal gap-2 pl-5 text-sm">
      {semChaves && (
        <>
          <li>
            Abra{' '}
            <a href="https://my.telegram.org" target="_blank" rel="noopener noreferrer" className="font-medium text-destaque underline underline-offset-4">
              my.telegram.org<span className="sr-only"> (nova aba)</span>
            </a>{' '}
            e entre com o seu telefone. O código chega no app do Telegram.
          </li>
          <li>
            Clique em <strong>API development tools</strong> e crie um app: título "Radar de Vagas", nome curto "radarvagas", plataforma
            Desktop. Guarde o <strong>api_id</strong> e o <strong>api_hash</strong> que aparecem. Não mande para ninguém.
          </li>
        </>
      )}
      <li>
        No terminal, na pasta do radar, rode <code>npm run telegram:entrar</code> e responda o que ele pedir
        {semChaves ? ': api_id, api_hash, telefone e o código que chega no app.' : ': telefone e o código que chega no app.'}
      </li>
      <li>Volte aqui e recarregue a página. Depois clique em "Atualizar lista" e escolha os grupos.</li>
    </ol>
  );
}

type PropsDaEscolha = {
  grupos: GrupoTelegram[];
  aoSalvar: (dados: SituacaoTelegram) => void;
  aoMudar: () => void;
  aoReler: (dados: SituacaoTelegram) => void;
};

function EscolhaDeGrupos({ grupos, aoSalvar, aoMudar, aoReler }: PropsDaEscolha) {
  const id = useId();
  const [marcados, setMarcados] = useState(() => new Set(grupos.filter((g) => g.escolhido).map((g) => g.id)));
  const [busca, setBusca] = useState('');
  const salvar = useMutation({ mutationFn: escolherGruposTelegram, onSuccess: aoSalvar });

  if (grupos.length === 0) {
    return <p className="mt-4 text-sm text-texto-suave">Nenhum grupo na lista ainda. Clique em "Atualizar lista" para buscar os grupos em que você está.</p>;
  }

  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const visiveis = grupos.filter((g) => termo === '' || g.nome.toLocaleLowerCase('pt-BR').includes(termo));

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!salvar.isPending) salvar.mutate([...marcados]);
  }

  return (
    <form onSubmit={enviar} className="mt-5 border-t border-borda pt-4" noValidate>
      <label htmlFor={`${id}-busca`} className="font-medium">
        Procurar grupo
      </label>
      <input
        id={`${id}-busca`}
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        className={`mt-1 max-w-sm ${estiloDeEntrada()}`}
      />
      <fieldset className="mt-4">
        <legend className="font-medium">
          Grupos para ler ({marcados.size} de {grupos.length} escolhidos)
        </legend>
        {visiveis.length === 0 && <p className="mt-2 text-sm text-texto-suave">Nenhum grupo com esse nome.</p>}
        <ul className="mt-2 grid max-h-96 gap-1 overflow-y-auto">
          {visiveis.map((grupo) => (
            <li key={grupo.id}>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-campo px-2 py-1.5 hover:bg-superficie-suave">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-destaque"
                  checked={marcados.has(grupo.id)}
                  onChange={(e) => {
                    const novos = new Set(marcados);
                    if (e.target.checked) novos.add(grupo.id);
                    else novos.delete(grupo.id);
                    setMarcados(novos);
                    aoMudar();
                  }}
                />
                <span>
                  <span className="font-medium wrap-anywhere">{grupo.nome}</span>
                  {grupo.lidoEm && (
                    <span className="block text-sm text-texto-suave">
                      Lido em {formatarData(grupo.lidoEm)}: {grupo.mensagensLidas} {grupo.mensagensLidas === 1 ? 'mensagem' : 'mensagens'},{' '}
                      {grupo.vagasEncontradas} {grupo.vagasEncontradas === 1 ? 'vaga' : 'vagas'} até agora
                    </span>
                  )}
                </span>
              </label>
              {/* Fora do label: só para grupo já salvo como marcado, porque a releitura usa o que está salvo. */}
              {grupo.escolhido && <AtividadeDoGrupo grupo={grupo} aoReler={aoReler} />}
            </li>
          ))}
        </ul>
      </fieldset>
      <div aria-live="polite" className="mt-3 grid gap-2">
        {salvar.isError && <Aviso tom="perigo">{mensagemDoErro(salvar.error)}</Aviso>}
      </div>
      <Botao type="submit" variante="principal" className="mt-3" aria-disabled={salvar.isPending}>
        {salvar.isPending ? 'Salvando...' : 'Salvar grupos'}
      </Botao>
    </form>
  );
}

/** Quantas mensagens o grupo teve nos últimos 30 dias: um grupo parado deixa de valer a leitura. E o botão de reler. */
function AtividadeDoGrupo({ grupo, aoReler }: { grupo: GrupoTelegram; aoReler: (dados: SituacaoTelegram) => void }) {
  const cliente = useQueryClient();
  const reler = useMutation({
    mutationFn: () => relerGrupoTelegram(grupo.id),
    onSuccess: async (dados) => {
      aoReler(dados.situacao);
      // Vagas novas mudam a fila, o Top e os números das outras telas.
      if (dados.novas > 0) await cliente.invalidateQueries({ predicate: (consulta) => consulta.queryKey[0] !== CHAVE[0] });
    },
  });
  const { mensagens30Dias: quantas, ultimaMensagemEm: ultima } = grupo;

  return (
    <div className="ml-9 grid gap-2 pb-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-texto-suave">
        {quantas === null ? (
          <span>A atividade aparece depois da próxima leitura.</span>
        ) : (
          <>
            {quantas === 0 && <Badge tom="alerta">Parado</Badge>}
            <span>
              {quantas} {quantas === 1 ? 'mensagem' : 'mensagens'} nos últimos 30 dias
              {ultima ? ` · última em ${formatarData(ultima)}` : ' · nenhuma mensagem encontrada'}
            </span>
          </>
        )}
        <Botao
          type="button"
          variante="fantasma"
          tamanho="pequeno"
          aria-disabled={reler.isPending}
          aria-label={reler.isPending ? undefined : `Reler últimos 30 dias de ${grupo.nome}`}
          onClick={() => {
            if (!reler.isPending) reler.mutate();
          }}
        >
          {reler.isPending ? 'Relendo...' : 'Reler últimos 30 dias'}
        </Botao>
      </div>
      <div aria-live="polite">
        {reler.isError && <Aviso tom="perigo">{mensagemDoErro(reler.error)}</Aviso>}
        {reler.isSuccess && (
          <Aviso tom="sucesso">
            Reli {reler.data.mensagens} {reler.data.mensagens === 1 ? 'mensagem' : 'mensagens'}: {reler.data.vagas}{' '}
            {reler.data.vagas === 1 ? 'vaga' : 'vagas'}, {reler.data.novas} {reler.data.novas === 1 ? 'nova' : 'novas'} na fila.
          </Aviso>
        )}
      </div>
    </div>
  );
}
