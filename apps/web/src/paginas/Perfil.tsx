import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lerPerfil, salvarPerfil } from '../api/perfil';
import { mensagemDoErro } from '../componentes/mensagemDoErro';
import { Curriculos } from '../componentes/perfil/Curriculos';
import { FormularioPerfil } from '../componentes/perfil/FormularioPerfil';
import { RespostasSalvas } from '../componentes/perfil/RespostasSalvas';
import { Aviso } from '../componentes/ui/Aviso';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';
import { Esqueleto } from '../componentes/ui/Esqueleto';

export function Perfil() {
  const cliente = useQueryClient();
  // Sem recarregar sozinho: o formulário não pode mudar enquanto a pessoa edita.
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: lerPerfil, staleTime: Infinity, gcTime: 0 });
  const envio = useMutation({
    mutationFn: salvarPerfil,
    onSuccess: () =>
      Promise.all(['vagas', 'vaga', 'respostas', 'buscas-rapidas', 'top'].map((chave) => cliente.invalidateQueries({ queryKey: [chave] }))),
  });

  return (
    <>
      <title>Perfil - Radar de Vagas</title>
      <CabecalhoPagina titulo="Perfil" descricao="Fica só no banco da sua máquina. As respostas usam apenas o que está aqui." />
      <Curriculos />
      <div aria-live="polite" className="mt-10">
        {perfil.isPending && <Esqueleto rotulo="Carregando o perfil..." forma="linhas" quantidade={8} />}
        {perfil.isError && <Aviso tom="perigo">{mensagemDoErro(perfil.error)}</Aviso>}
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
      <RespostasSalvas />
    </>
  );
}

function contarNotas(quantas: number): string {
  if (quantas === 0) return 'Nenhuma nota mudou.';
  return quantas === 1 ? '1 vaga foi recalculada.' : `${quantas} vagas foram recalculadas.`;
}
