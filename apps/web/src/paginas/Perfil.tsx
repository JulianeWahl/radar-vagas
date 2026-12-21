import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lerPerfil, salvarPerfil } from '../api/perfil';
import { mensagemDoErro } from '../componentes/estilos';
import { Curriculos } from '../componentes/perfil/Curriculos';
import { FormularioPerfil } from '../componentes/perfil/FormularioPerfil';

export function Perfil() {
  const cliente = useQueryClient();
  // Sem recarregar sozinho: o formulário não pode mudar enquanto a pessoa edita.
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: lerPerfil, staleTime: Infinity, gcTime: 0 });
  const envio = useMutation({
    mutationFn: salvarPerfil,
    onSuccess: () =>
      Promise.all(['vagas', 'vaga', 'respostas'].map((chave) => cliente.invalidateQueries({ queryKey: [chave] }))),
  });

  return (
    <>
      <title>Perfil - Radar de Vagas</title>
      <h1 className="text-2xl font-semibold">Perfil</h1>
      <p className="mt-1 text-texto-suave">Fica só no banco da sua máquina. As respostas usam apenas o que está aqui.</p>
      <Curriculos />
      <div aria-live="polite" className="mt-10">
        {perfil.isPending && <p>Carregando o perfil...</p>}
        {perfil.isError && <p className="text-perigo">{mensagemDoErro(perfil.error)}</p>}
        {perfil.data?.perfil === null && <p>Você ainda não tem perfil. Só o nome é obrigatório.</p>}
      </div>
      {perfil.data && (
        <FormularioPerfil
          perfil={perfil.data.perfil}
          salvando={envio.isPending}
          erro={envio.error}
          sucesso={envio.data ? `Perfil salvo. ${contarNotas(envio.data.notasMudadas)}` : null}
          aoSalvar={(dados, aoFalhar) => envio.mutate(dados, { onError: aoFalhar })}
        />
      )}
    </>
  );
}

function contarNotas(quantas: number): string {
  if (quantas === 0) return 'Nenhuma nota mudou.';
  return quantas === 1 ? '1 vaga foi recalculada.' : `${quantas} vagas foram recalculadas.`;
}
