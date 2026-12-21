import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { buscarVaga, editarVaga } from '../api/vagas';
import { mensagemDoErro } from '../componentes/estilos';
import { FormularioVaga } from '../componentes/FormularioVaga';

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
      <h1 className="text-2xl font-semibold">Editar vaga</h1>
      <Link to="/" className="text-destaque underline">
        Voltar para a fila
      </Link>
      <div aria-live="polite">
        {vaga.isPending && <p className="mt-4">Carregando a vaga...</p>}
        {vaga.isError && <p className="mt-4 text-perigo">{mensagemDoErro(vaga.error)}</p>}
      </div>
      {vaga.data && vaga.data.fonte !== 'manual' && (
        <p className="mt-4">Só dá para editar vagas que você adicionou. As coletadas seguem o anúncio.</p>
      )}
      {vaga.data?.fonte === 'manual' && (
        <FormularioVaga
          inicial={vaga.data}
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
