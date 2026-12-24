import { useQuery } from '@tanstack/react-query';
import { buscarSaude } from '../api/saude';
import { RefreshCw } from 'lucide-react';
import { CartaoGmail } from '../componentes/CartaoGmail';
import { CartaoSincronizacao } from '../componentes/CartaoSincronizacao';
import { CartaoDiscord } from '../componentes/CartaoDiscord';
import { CartaoTelegram } from '../componentes/CartaoTelegram';
import { ForaDaDemo } from '../componentes/ForaDaDemo';
import { DEMO } from '../demo/modo';
import { Aviso } from '../componentes/ui/Aviso';
import { Badge } from '../componentes/ui/Badge';
import { Botao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { Tabela } from '../componentes/ui/Tabela';

export function Sistema() {
  if (DEMO) return <SistemaNaDemo />;
  return <SistemaLocal />;
}

/** Na demonstração não há API, banco, Gmail nem Telegram: a tela explica o que cada parte faz no radar real. */
function SistemaNaDemo() {
  const partes = [
    [
      'API e banco',
      'No radar real, a API em Node.js e o PostgreSQL rodam no computador de quem usa. Aqui, as telas usam dados fictícios guardados na própria página.',
    ],
    ['Alertas do Gmail', 'Lê, só com permissão de leitura, os alertas de vagas que chegam por e-mail.'],
    ['Grupos do Telegram', 'Lê, com a conta de quem usa, só os grupos de vagas escolhidos. Nunca envia nem responde.'],
    ['Vagas do Discord (opcional)', 'Desligado por padrão. Ligado, lê com um bot de quem usa só o canal de vagas configurado. Nunca envia, apaga nem reage.'],
    ['Buscar vagas novas', 'Coleta vagas do GitHub, do RSS do ProgramaThor e do Greenhouse pelo botão, ou sozinho: mensagens a cada 30 minutos e sites a cada 3 horas.'],
    ['Leitura de prints', 'Lê o texto de prints de vagas com o Tesseract, no próprio computador.'],
    ['Sincronização', 'Leva os dados para outro computador num pacote criptografado com AES-256-GCM, sem a sessão do Telegram nem o token do Gmail.'],
    ['Extensão do Chrome', 'Preenche formulários de candidatura com as respostas aprovadas, só no clique, sem enviar nada.'],
  ] as const;
  return (
    <>
      <title>Estado do sistema - Radar de Vagas</title>
      <CabecalhoPagina titulo="Estado do sistema" />
      <ForaDaDemo>Estas partes precisam do computador de quem usa e de contas reais, por isso ficam fora da demonstração.</ForaDaDemo>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        {partes.map(([nome, descricao]) => (
          <div key={nome} className="rounded-cartao border border-borda bg-superficie p-4">
            <dt className="font-semibold">{nome}</dt>
            <dd className="mt-1 text-sm text-texto-suave">{descricao}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function SistemaLocal() {
  const saude = useQuery({ queryKey: ['saude'], queryFn: buscarSaude });

  return (
    <>
      <title>Estado do sistema - Radar de Vagas</title>
      <CabecalhoPagina titulo="Estado do sistema" />
      <div aria-live="polite">
        {saude.isPending && <Esqueleto rotulo="Verificando a API e o banco..." forma="linhas" quantidade={2} />}
        {saude.isError && (
          <Aviso tom="perigo">
            A API não respondeu como esperado. Confira o terminal do <code>npm run dev</code>.
          </Aviso>
        )}
        {saude.isSuccess && (
          <Tabela legenda="Partes do radar" legendaEscondida>
            <thead>
              <tr>
                <th scope="col">Parte</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">API</th>
                <td>
                  <Badge tom="sucesso">Funcionando</Badge>
                </td>
              </tr>
              <tr>
                <th scope="row">Banco</th>
                <td>
                  {saude.data.banco === 'ok' ? (
                    <Badge tom="sucesso">Conectado</Badge>
                  ) : (
                    <span className="text-perigo">Fora do ar. Confira se o Docker está aberto.</span>
                  )}
                </td>
              </tr>
            </tbody>
          </Tabela>
        )}
      </div>
      <Botao className="mt-5" onClick={() => void saude.refetch()}>
        <RefreshCw aria-hidden="true" className="size-4" />
        Verificar de novo
      </Botao>
      <CartaoGmail />
      <CartaoTelegram />
      <CartaoDiscord />
      <CartaoSincronizacao />
    </>
  );
}
