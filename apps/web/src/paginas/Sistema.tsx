import { useQuery } from '@tanstack/react-query';
import { buscarSaude } from '../api/saude';
import { RefreshCw } from 'lucide-react';
import { CartaoGmail } from '../componentes/CartaoGmail';
import { CartaoTelegram } from '../componentes/CartaoTelegram';
import { Aviso } from '../componentes/ui/Aviso';
import { Badge } from '../componentes/ui/Badge';
import { Botao } from '../componentes/ui/Botao';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Esqueleto } from '../componentes/ui/Esqueleto';
import { Tabela } from '../componentes/ui/Tabela';

export function Sistema() {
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
    </>
  );
}
