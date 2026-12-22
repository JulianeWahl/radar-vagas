import { esquemaStatus, STATUS_QUE_ESPERAM_RETORNO, type Candidatura, type Status } from '@radar/contratos';
import { useMutation } from '@tanstack/react-query';
import { useId, useRef, type SyntheticEvent } from 'react';
import { mudarStatus, registrarCobranca } from '../../api/candidaturas';
import { ErroDaApi } from '../../api/cliente';
import { mensagemDoErro } from '../mensagemDoErro';
import { NOME_DO_STATUS } from '../rotulos';
import { Botao, estiloDeBotao } from '../ui/Botao';
import { estiloDeEntrada } from '../ui/Campo';
import { Select } from '../ui/Select';
import { Cartao } from '../ui/Cartao';

type Props = { candidatura: Candidatura; aoMudar: (nova: Candidatura) => void };
type Registro = { tipo: 'status'; status: Exclude<Status, 'autorizada'> } | { tipo: 'cobranca' };

const hojeLocal = () => new Date().toLocaleDateString('sv-SE');

export function Andamento({ candidatura, aoMudar }: Props) {
  const id = useId();
  const aviso = useRef<HTMLDivElement>(null);
  const envio = useMutation({
    mutationFn: ({ registro, observacao, data }: { registro: Registro; observacao: string; data: string }) => {
      const extras = { ...(observacao && { observacao }), ...(data && data !== hojeLocal() && { data }) };
      return registro.tipo === 'cobranca'
        ? registrarCobranca(candidatura.id, extras)
        : mudarStatus(candidatura.id, { status: registro.status, ...extras });
    },
    onSuccess: (nova) => {
      aoMudar(nova);
      // O formulário muda depois do registro, então o foco vai para a mensagem.
      aviso.current?.focus();
    },
  });

  function enviar(evento: SyntheticEvent<HTMLFormElement>, registro: Registro | null) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const texto = (nome: string) => {
      const valor = dados.get(nome);
      return typeof valor === 'string' ? valor.trim() : '';
    };
    const escolhido = esquemaStatus.exclude(['autorizada']).safeParse(texto('status'));
    const final = registro ?? (escolhido.success ? { tipo: 'status' as const, status: escolhido.data } : null);
    if (!final || envio.isPending) return;
    envio.mutate({ registro: final, observacao: texto('observacao'), data: texto('data') });
    evento.currentTarget.reset();
  }

  const opcoes = esquemaStatus.options.filter((s) => s !== 'autorizada' && s !== candidatura.status);
  const podeCobrar = STATUS_QUE_ESPERAM_RETORNO.includes(candidatura.status);
  const link = candidatura.vaga.urlCandidatura ?? candidatura.vaga.url;
  const campos = envio.error instanceof ErroDaApi ? envio.error.campos : {};

  return (
    <Cartao como="section" aria-labelledby={`${id}-titulo`} className="mt-6">
      <h2 id={`${id}-titulo`} className="text-xl font-semibold">
        Andamento
      </h2>
      <div ref={aviso} tabIndex={-1} aria-live="polite">
        {envio.isError && <p className="mt-2 text-perigo">{mensagemDoErro(envio.error)} {campos.data?.join(' ')}</p>}
        {envio.isSuccess && (
          <p className="mt-2 text-sucesso">
            {envio.variables.registro.tipo === 'cobranca'
              ? 'Cobrança registrada.'
              : `Status mudou para ${NOME_DO_STATUS[envio.variables.registro.status].toLowerCase()}.`}
          </p>
        )}
      </div>

      {candidatura.status === 'autorizada' && (
        <>
          <p className="mt-2">
            Ainda não enviada. Abra o site da vaga, cole as respostas abaixo e depois marque como enviada.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a href={link} target="_blank" rel="noopener noreferrer" className={estiloDeBotao({ variante: 'secundario' })}>
              Abrir site da vaga<span className="sr-only"> (nova aba)</span>
            </a>
            <form onSubmit={(evento) => enviar(evento, { tipo: 'status', status: 'enviada' })}>
              <Botao variante="principal" type="submit" aria-disabled={envio.isPending}>
                Marcar como enviada
              </Botao>
            </form>
          </div>
        </>
      )}

      <form onSubmit={(evento) => enviar(evento, null)} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-status`} className="font-medium">
            Novo status
          </label>
          <Select id={`${id}-status`} name="status" required defaultValue="" className={`mt-1 ${estiloDeEntrada()}`}>
            <option value="" disabled>
              Escolha
            </option>
            {opcoes.map((status) => (
              <option key={status} value={status}>
                {NOME_DO_STATUS[status]}
              </option>
            ))}
          </Select>
        </div>
        <CamposComuns id={`${id}-mudanca`} minimo={candidatura.ultimoEventoEm} />
        <div className="sm:col-span-2">
          <Botao variante="secundario" type="submit" aria-disabled={envio.isPending}>
            Registrar status
          </Botao>
        </div>
      </form>

      {podeCobrar && (
        <form onSubmit={(evento) => enviar(evento, { tipo: 'cobranca' })} className="mt-6 grid gap-3 border-t border-borda pt-4 sm:grid-cols-2">
          <p className="sm:col-span-2">
            Cobrou a empresa? Registre aqui. O status continua o mesmo, e a contagem de 7 dias recomeça.
          </p>
          <CamposComuns id={`${id}-cobranca`} minimo={candidatura.ultimoEventoEm} />
          <div className="sm:col-span-2">
            <Botao variante="secundario" type="submit" aria-disabled={envio.isPending}>
              Registrar cobrança
            </Botao>
          </div>
        </form>
      )}
    </Cartao>
  );
}

function CamposComuns({ id, minimo }: { id: string; minimo: string }) {
  return (
    <>
      <div>
        <label htmlFor={`${id}-data`} className="font-medium">
          Quando
        </label>
        <input
          id={`${id}-data`}
          name="data"
          type="date"
          min={new Date(minimo).toLocaleDateString('sv-SE')}
          max={hojeLocal()}
          aria-describedby={`${id}-dica`}
          className={`mt-1 ${estiloDeEntrada()}`}
        />
        <p id={`${id}-dica`} className="text-sm text-texto-suave">
          Em branco, vale hoje. Não pode ser antes do último registro.
        </p>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-observacao`} className="font-medium">
          Observação (opcional)
        </label>
        <input id={`${id}-observacao`} name="observacao" maxLength={1000} autoComplete="off" className={`mt-1 ${estiloDeEntrada()}`} />
      </div>
    </>
  );
}
