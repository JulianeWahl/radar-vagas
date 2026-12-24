import { STATUS_QUE_A_VAGA_ENCERRADA_FECHA, type Vaga } from '@radar/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { desfazerEncerramento, encerrarVaga } from '../api/vagas';
import { useAvisoGlobal } from './AvisoGlobal';
import { mensagemDoErro } from './mensagemDoErro';
import { Botao } from './ui/Botao';

type VagaDoBotao = Pick<Vaga, 'id' | 'titulo' | 'situacao' | 'candidaturaStatus'>;

/** Na fila, ou com candidatura ainda sem resposta da empresa. Entrevista e oferta não mudam sozinhas. */
export const podeEncerrar = (vaga: Pick<Vaga, 'situacao' | 'candidaturaStatus'>): boolean =>
  vaga.situacao === 'nova' ||
  (vaga.situacao === 'autorizada' && vaga.candidaturaStatus !== null && STATUS_QUE_A_VAGA_ENCERRADA_FECHA.includes(vaga.candidaturaStatus));

/** Encerrada por você: a vaga fora da fila ou a candidatura com status Encerrada. */
export const encerradaPorVoce = (vaga: Pick<Vaga, 'situacao' | 'candidaturaStatus'>): boolean =>
  vaga.situacao === 'encerrada' || vaga.candidaturaStatus === 'encerrada';

/** Atualiza tudo que mostra a vaga: Top 10, fila, detalhe e candidaturas. */
function useAtualizarVaga() {
  const cliente = useQueryClient();
  return async (vaga: Vaga) => {
    cliente.setQueryData(['vaga', String(vaga.id)], vaga);
    await Promise.all([['top'], ['vagas'], ['candidaturas']].map((queryKey) => cliente.invalidateQueries({ queryKey })));
  };
}

/**
 * "Vaga encerrada" no Top 10, na fila e no detalhe. A vaga sai na hora, e o aviso no canto da tela traz o Desfazer,
 * que continua lá mesmo depois que o cartão some.
 */
export function BotaoVagaEncerrada({ vaga }: { vaga: VagaDoBotao }) {
  const mostrar = useAvisoGlobal();
  const atualizar = useAtualizarVaga();
  const encerrar = useMutation({
    mutationFn: () => encerrarVaga(vaga.id),
    onSuccess: async (atualizada) => {
      await atualizar(atualizada);
      mostrar({
        tom: 'sucesso',
        texto:
          atualizada.candidaturaStatus === 'encerrada'
            ? `Encerrada: ${vaga.titulo}. A candidatura ficou como Encerrada.`
            : `Encerrada: ${vaga.titulo}. Ela saiu da fila e do Top 10.`,
        // O botão clicado some da tela: o foco vai para o Desfazer.
        focar: true,
        desfazer: async () => {
          try {
            await atualizar(await desfazerEncerramento(vaga.id));
            mostrar({ tom: 'sucesso', texto: `Desfeito: ${vaga.titulo} voltou para onde estava.` });
          } catch (erro) {
            mostrar({ tom: 'perigo', texto: erro instanceof Error ? mensagemDoErro(erro) : 'Não foi possível desfazer.' });
          }
        },
      });
    },
    onError: (erro) => mostrar({ tom: 'perigo', texto: mensagemDoErro(erro) }),
  });

  if (!podeEncerrar(vaga)) return null;
  return (
    <Botao variante="fantasma" aria-disabled={encerrar.isPending} onClick={() => !encerrar.isPending && encerrar.mutate()}>
      Vaga encerrada<span className="sr-only">: {vaga.titulo}</span>
    </Botao>
  );
}

/** Na aba Encerradas e no detalhe: devolve a vaga à fila, ou a candidatura ao status de antes. */
export function BotaoReabrir({ vaga }: { vaga: VagaDoBotao }) {
  const mostrar = useAvisoGlobal();
  const atualizar = useAtualizarVaga();
  const reabrir = useMutation({
    mutationFn: () => desfazerEncerramento(vaga.id),
    onSuccess: async (atualizada) => {
      await atualizar(atualizada);
      mostrar({ tom: 'sucesso', texto: `Reaberta: ${vaga.titulo}.`, focar: true });
    },
    onError: (erro) => mostrar({ tom: 'perigo', texto: mensagemDoErro(erro) }),
  });

  if (!encerradaPorVoce(vaga)) return null;
  return (
    <Botao aria-disabled={reabrir.isPending} onClick={() => !reabrir.isPending && reabrir.mutate()}>
      Reabrir<span className="sr-only"> {vaga.titulo}</span>
    </Botao>
  );
}
