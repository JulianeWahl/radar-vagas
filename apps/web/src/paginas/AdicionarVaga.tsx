import { useMutation, useQueryClient } from '@tanstack/react-query';
import { adicionarVaga } from '../api/vagas';
import { FormularioVaga } from '../componentes/FormularioVaga';
import { CabecalhoPagina } from '../componentes/ui/CabecalhoPagina';

export function AdicionarVaga() {
  const cliente = useQueryClient();
  const envio = useMutation({
    mutationFn: adicionarVaga,
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['vagas'] }),
  });

  return (
    <>
      <title>Adicionar vaga - Radar de Vagas</title>
      <CabecalhoPagina titulo="Adicionar vaga" descricao="Cole aqui uma vaga do LinkedIn, da Gupy ou de qualquer site." />
      <FormularioVaga
        textoDoBotao="Salvar vaga"
        salvando={envio.isPending}
        erro={envio.error}
        sucesso={envio.data ? `Vaga salva: ${envio.data.titulo}. ${descreverNota(envio.data.nota)}` : null}
        aoSalvar={(vaga, formulario) =>
          envio.mutate(vaga, {
            onSuccess: () => {
              formulario.reset();
              formulario.querySelector('input')?.focus();
            },
          })
        }
      />
    </>
  );
}

const descreverNota = (nota: number | null) =>
  nota === null ? 'Ela fica sem nota até você preencher o perfil.' : `Nota ${nota}.`;
