import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { buscarVaga, editarVaga } from '../api/vagas';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { FormularioVaga } from '../componentes/FormularioVaga';
import { ArrowLeft } from 'lucide-react';
import { Aviso } from '../componentes/ui/Aviso';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Esqueleto } from '../componentes/ui/Esqueleto';

export function EditarVaga() {
  const { id = '' } = useParams();
  const cliente = useQueryClient();
  // Sem recarregar sozinho: o formulário não pode mudar enquanto a pessoa edita.
  const vaga = useQuery({ queryKey: ['vaga', id], queryFn: () => buscarVaga(id), staleTime: Infinity, gcTime: 0 });
  const envio = useMutation({
    mutationFn: (dados: Parameters<typeof editarVaga>[1]) => editarVaga(Number(id), dados),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['vagas'] }),
  });

  return (
    <>
      <title>Editar vaga - Radar de Vagas</title>
      <CabecalhoPagina
        titulo="Editar vaga"
        antes={
          <Link to="/fila" className="inline-flex items-center gap-1.5 font-medium text-destaque underline underline-offset-4">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Voltar para a fila
          </Link>
        }
      />
      <div aria-live="polite">
        {vaga.isPending && <Esqueleto rotulo="Carregando a vaga..." forma="linhas" quantidade={6} />}
        {vaga.isError && <Aviso tom="perigo">{mensagemDoErro(vaga.error)}</Aviso>}
      </div>
      {vaga.data && vaga.data.fonte !== 'manual' && (
        <p className="mt-4">Só dá para editar vagas que você adicionou. As coletadas seguem o anúncio.</p>
      )}
      {vaga.data?.fonte === 'manual' && (
        <FormularioVaga
          inicial={{ ...vaga.data, url: vaga.data.url ?? '' }}
          textoDoBotao="Salvar mudanças"
          salvando={envio.isPending}
          erro={envio.error}
          sucesso={envio.data ? `Mudanças salvas. Nota ${envio.data.nota ?? 'ainda não calculada'}.` : null}
          aoSalvar={(dados) => envio.mutate(dados)}
        />
      )}
    </>
  );
}
