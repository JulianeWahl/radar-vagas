import { DIAS_MESMA_EMPRESA, type Vaga } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { useId, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { buscarCandidaturasRecentes, desfazerCandidaturaDireta, registrarCandidaturaDireta } from '../api/candidaturas';
import { listarCurriculos } from '../api/perfil';
import { useAvisoGlobal } from './AvisoGlobal';
import { mensagemDoErro } from './mensagemDoErro';
import { formatarData, NOME_DO_IDIOMA, NOME_DO_STATUS } from './rotulos';
import { Aviso } from './ui/Aviso';
import { Botao } from './ui/Botao';
import { estiloDeEntrada } from './ui/Campo';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';

type Props = {
  vaga: Pick<Vaga, 'id' | 'titulo' | 'empresa'>;
  /** Abre a confirmação assim que aparece: na tela Analisar vaga, a vaga acabou de ser salva por este clique. */
  iniciarAberto?: boolean;
};

/** Para quando a candidatura foi feita direto no site, sem autorizar antes no radar. */
export function JaMeCandidatei({ vaga, iniciarAberto = false }: Props) {
  const id = useId();
  const [aberto, setAberto] = useState(iniciarAberto);
  const [escolhido, setEscolhido] = useState('');
  const [faltaEscolher, setFaltaEscolher] = useState(false);
  const cliente = useQueryClient();
  const mostrar = useAvisoGlobal();
  const curriculos = useQuery({ queryKey: ['curriculos'], queryFn: listarCurriculos, enabled: aberto });
  const recentes = useQuery({
    queryKey: ['candidaturas-recentes', vaga.id],
    queryFn: () => buscarCandidaturasRecentes(vaga.id),
    enabled: aberto,
  });

  const atualizar = () =>
    Promise.all(
      [['vagas'], ['vaga', String(vaga.id)], ['candidaturas'], ['candidaturas-recentes'], ['top']].map((queryKey) =>
        cliente.invalidateQueries({ queryKey }),
      ),
    );

  const registro = useMutation({
    mutationFn: (curriculoId: number) => registrarCandidaturaDireta(vaga.id, { curriculoId }),
    onSuccess: async (candidatura) => {
      setAberto(false);
      mostrar({
        tom: 'sucesso',
        texto: `Candidatura registrada como enviada: ${vaga.titulo}.`,
        focar: true,
        desfazer: async () => {
          try {
            await desfazerCandidaturaDireta(candidatura.id);
            await atualizar();
            mostrar({ tom: 'sucesso', texto: `Desfeito: ${vaga.titulo} voltou à fila.` });
          } catch (erro) {
            mostrar({ tom: 'perigo', texto: erro instanceof Error ? mensagemDoErro(erro) : 'Não foi possível desfazer.' });
          }
        },
      });
      await atualizar();
    },
  });

  function confirmar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (registro.isPending) return;
    if (!escolhido) {
      setFaltaEscolher(true);
      return;
    }
    registro.mutate(Number(escolhido));
  }

  const lista = curriculos.data?.curriculos ?? [];
  const daMesmaEmpresa = recentes.data?.recentes ?? [];
  const formulario = `${id}-formulario`;

  return (
    <>
      <Botao variante="secundario" onClick={() => setAberto(true)}>
        <Send aria-hidden="true" className="size-4" />
        Já me candidatei<span className="sr-only"> a {vaga.titulo}</span>
      </Botao>
      <Modal
        aberto={aberto}
        titulo="Já me candidatei"
        aoFechar={() => setAberto(false)}
        acoes={
          <>
            <Botao variante="fantasma" onClick={() => setAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" form={formulario} variante="principal" aria-disabled={registro.isPending || lista.length === 0}>
              {registro.isPending ? 'Registrando...' : 'Confirmar'}
            </Botao>
          </>
        }
      >
        <p>
          {vaga.titulo}
          {vaga.empresa && `, ${vaga.empresa}`}. A candidatura fica como <strong>Enviada</strong>, com a data de hoje, e a vaga
          sai da fila.
        </p>

        <div aria-live="polite" className="mt-3 grid gap-3">
          {daMesmaEmpresa.length > 0 && (
            <Aviso tom="alerta">
              <p>
                Você já tem candidatura {daMesmaEmpresa.length === 1 ? 'nesta empresa' : `${daMesmaEmpresa.length} vezes nesta empresa`} nos
                últimos {DIAS_MESMA_EMPRESA} dias:
              </p>
              <ul className="mt-1 list-disc pl-5">
                {daMesmaEmpresa.map((c) => (
                  <li key={c.id}>
                    {c.cargo} ({NOME_DO_STATUS[c.status]}, {formatarData(c.autorizadaEm)})
                  </li>
                ))}
              </ul>
            </Aviso>
          )}
          {recentes.isError && <Aviso tom="perigo">Não foi possível conferir as candidaturas nesta empresa. {mensagemDoErro(recentes.error)}</Aviso>}
          {registro.isError && <Aviso tom="perigo">{mensagemDoErro(registro.error)}</Aviso>}
        </div>

        {curriculos.isPending && <p className="mt-3">Carregando os currículos...</p>}
        {curriculos.isError && <p className="mt-3 text-perigo">{mensagemDoErro(curriculos.error)}</p>}
        {curriculos.isSuccess && lista.length === 0 && (
          <p className="mt-3">
            Você ainda não enviou um currículo.{' '}
            <Link to="/perfil#curriculos" className="text-destaque underline underline-offset-4">
              Envie na tela Perfil
            </Link>
            .
          </p>
        )}
        {lista.length > 0 && (
          <form id={formulario} onSubmit={confirmar} className="mt-4" noValidate>
            <label htmlFor={`${id}-curriculo`} className="font-medium">
              Qual currículo você usou?
            </label>
            <Select
              id={`${id}-curriculo`}
              value={escolhido}
              required
              aria-invalid={faltaEscolher}
              aria-describedby={faltaEscolher ? `${id}-erro` : undefined}
              onChange={(evento) => {
                setEscolhido(evento.target.value);
                setFaltaEscolher(false);
              }}
              className={`mt-1 ${estiloDeEntrada(faltaEscolher)}`}
            >
              <option value="">Escolha</option>
              {lista.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} ({NOME_DO_IDIOMA[c.idioma]})
                </option>
              ))}
            </Select>
            {faltaEscolher && (
              <p id={`${id}-erro`} className="mt-1 text-sm text-perigo">
                Escolha o currículo que você usou.
              </p>
            )}
          </form>
        )}
      </Modal>
    </>
  );
}
