import { RESULTADOS_DA_CONEXAO, type ResultadoDaConexao } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { useId } from 'react';
import { useSearchParams } from 'react-router';
import { buscarResumoAlertas, buscarSituacaoGmail, desconectarGmail, ENDERECO_CONECTAR_GMAIL } from '../api/gmail';
import { formatarData, nomeDaFonte } from './rotulos';
import { mensagemDoErro } from './mensagemDoErro';
import { Aviso, type TomDoAviso } from './ui/Aviso';
import { Badge } from './ui/Badge';
import { Botao, estiloDeBotao } from './ui/Botao';
import { Cartao } from './ui/Cartao';
import { Esqueleto } from './ui/Esqueleto';

// Textos fixos: o código vem no endereço, e um link de fora não consegue pôr outra frase na tela.
// Nulo quando a lista do cartão já diz o que falta, sempre com o estado de agora.
const RESULTADOS: Record<ResultadoDaConexao, { tom: TomDoAviso; texto: string } | null> = {
  conectado: { tom: 'sucesso', texto: 'Gmail conectado. O radar só lê, e só a conta de alertas.' },
  negado: { tom: 'alerta', texto: 'Você não autorizou o acesso no Google. Nada foi guardado.' },
  pedido_invalido: {
    tom: 'perigo',
    texto: 'Este retorno do Google não foi pedido por este radar, ou demorou mais de 10 minutos. Clique em Conectar Gmail de novo.',
  },
  conta_errada: {
    tom: 'perigo',
    texto: 'Você entrou com uma conta diferente da GMAIL_CONTA do .env. O acesso foi revogado e nada foi guardado.',
  },
  escopo_errado: {
    tom: 'perigo',
    texto: 'O Google concedeu mais do que leitura. O acesso foi revogado e nada foi guardado. Confira se o projeto pede só gmail.readonly.',
  },
  sem_credencial: null,
  credencial_invalida: null,
  sem_conta: null,
  falha: { tom: 'perigo', texto: 'O Google não respondeu como esperado. Veja o terminal do npm run dev e tente de novo.' },
};

function lerResultado(valor: string | null): { tom: TomDoAviso; texto: string } | null {
  const resultado = RESULTADOS_DA_CONEXAO.find((possivel) => possivel === valor);
  return resultado ? RESULTADOS[resultado] : null;
}

export function CartaoGmail() {
  const titulo = useId();
  const [parametros] = useSearchParams();
  const resultado = lerResultado(parametros.get('gmail'));
  const cliente = useQueryClient();
  const situacao = useQuery({ queryKey: ['gmail'], queryFn: buscarSituacaoGmail });
  const resumo = useQuery({ queryKey: ['alertas'], queryFn: buscarResumoAlertas, enabled: situacao.data?.conectado === true });
  const desconectar = useMutation({
    mutationFn: desconectarGmail,
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['gmail'] }),
  });

  return (
    <Cartao como="section" aria-labelledby={titulo} className="mt-8">
      <h2 id={titulo} className="flex items-center gap-2 text-xl">
        <Mail aria-hidden="true" className="size-5 text-destaque" />
        Alertas por e-mail
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        O radar lê só a conta de alertas, com permissão de leitura. Ele nunca envia nem apaga e-mails.
      </p>

      <div aria-live="polite" className="mt-4 grid gap-3">
        {resultado && !desconectar.isSuccess && <Aviso tom={resultado.tom}>{resultado.texto}</Aviso>}
        {desconectar.isSuccess &&
          (desconectar.data.revogado ? (
            <Aviso tom="sucesso">Gmail desconectado. O Google revogou o acesso e o token foi apagado.</Aviso>
          ) : (
            <Aviso tom="alerta">
              O token foi apagado daqui, mas o Google não confirmou a revogação. Confira em myaccount.google.com/permissions.
            </Aviso>
          ))}
        {desconectar.isError && <Aviso tom="perigo">{mensagemDoErro(desconectar.error)}</Aviso>}
        {situacao.isPending && <Esqueleto rotulo="Verificando o Gmail..." forma="linhas" quantidade={1} />}
        {situacao.isError && <Aviso tom="perigo">{mensagemDoErro(situacao.error)}</Aviso>}
      </div>

      {situacao.isSuccess && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {situacao.data.conectado ? (
            <>
              <Badge tom="sucesso">Conectado</Badge>
              <span className="text-sm wrap-anywhere">{situacao.data.conta}</span>
              <Botao
                variante="secundario"
                aria-disabled={desconectar.isPending}
                onClick={() => {
                  if (!desconectar.isPending) desconectar.mutate();
                }}
              >
                {desconectar.isPending ? 'Desconectando...' : 'Desconectar'}
              </Botao>
            </>
          ) : situacao.data.credencial && situacao.data.contaConfigurada ? (
            <a href={ENDERECO_CONECTAR_GMAIL} className={estiloDeBotao({ variante: 'principal' })}>
              Conectar Gmail
            </a>
          ) : (
            <ul className="grid gap-1 text-sm">
              {!situacao.data.credencial && <li>Falta o arquivo dados/gmail-credencial.json, ou ele não é de um "App para computador". Depois de pôr, recarregue a página.</li>}
              {!situacao.data.contaConfigurada && <li>Falta GMAIL_CONTA no .env. Depois de pôr, reinicie a API.</li>}
            </ul>
          )}
        </div>
      )}

      {situacao.data?.conectado && resumo.isSuccess && (
        <div className="mt-5 border-t border-borda pt-4 text-sm">
          <p>
            {resumo.data.ultimaLeitura
              ? `Última leitura em ${formatarData(resumo.data.ultimaLeitura)}. ${resumo.data.lidos} alerta(s) lido(s) até agora.`
              : 'Nenhum alerta lido ainda. A leitura acontece junto com "Buscar vagas novas".'}
          </p>
          {resumo.data.naoReconhecidos.length > 0 && (
            <>
              <h3 className="mt-3 font-sans text-base font-semibold">Alertas que o radar não reconheceu</h3>
              <p className="text-texto-suave">Nada foi inventado a partir deles. Abra no Gmail para conferir as vagas.</p>
              <ul className="mt-2 grid gap-1.5">
                {resumo.data.naoReconhecidos.map((email) => (
                  <li key={`${email.recebidoEm}-${email.assunto}`} className="wrap-anywhere">
                    <span className="font-medium">{email.fonte ? nomeDaFonte(email.fonte) : email.remetente}</span>, {formatarData(email.recebidoEm)}: {email.assunto || '(sem assunto)'}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {situacao.data?.conectado && resumo.isError && <Aviso tom="perigo" className="mt-4">{mensagemDoErro(resumo.error)}</Aviso>}
    </Cartao>
  );
}
