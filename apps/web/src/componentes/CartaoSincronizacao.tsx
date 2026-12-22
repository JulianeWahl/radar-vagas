import { SENHA_MINIMA, type EstadoSincronizacao, type MarcoDeSincronizacao } from '@radar/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight } from 'lucide-react';
import { useEffect, useId, useState, type SyntheticEvent } from 'react';
import { useLocation } from 'react-router';
import { ErroDaApi } from '../api/cliente';
import { baixarPacote, buscarSincronizacao, exportarDados, importarDados, lerComoBase64 } from '../api/sincronizacao';
import { mensagemDoErro } from './mensagemDoErro';
import { Aviso } from './ui/Aviso';
import { Badge } from './ui/Badge';
import { Botao } from './ui/Botao';
import { Campo } from './ui/Campo';
import { Cartao } from './ui/Cartao';
import { Esqueleto } from './ui/Esqueleto';

export const CHAVE_SINCRONIZACAO = ['sincronizacao'];

const dataEHora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );

// Recusas que a caixa "Descartar as mudanças deste computador" resolve.
const RECUSAS = new Set(['MUDANCAS_LOCAIS', 'PACOTE_ANTIGO']);

export function CartaoSincronizacao() {
  const titulo = useId();
  const { hash } = useLocation();
  const estado = useQuery({ queryKey: CHAVE_SINCRONIZACAO, queryFn: buscarSincronizacao });

  // O aviso do topo leva para cá.
  useEffect(() => {
    if (hash === '#sincronizacao' && estado.isSuccess) document.getElementById('sincronizacao')?.scrollIntoView({ block: 'start' });
  }, [hash, estado.isSuccess]);

  return (
    <Cartao como="section" id="sincronizacao" aria-labelledby={titulo} className="mt-8 scroll-mt-4">
      <h2 id={titulo} className="flex items-center gap-2 text-xl">
        <ArrowLeftRight aria-hidden="true" className="size-5 text-destaque" />
        Sincronização
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Leva o banco, os currículos e as empresas acompanhadas para o seu outro computador, num pacote criptografado com uma senha que você
        escolhe e que não fica guardada. A sessão do Telegram, o token do Gmail e o <code>.env</code> nunca vão no pacote: em cada
        computador, conecte de novo.
      </p>
      <div aria-live="polite" className="mt-4">
        {estado.isPending && <Esqueleto rotulo="Conferindo a sincronização..." forma="linhas" quantidade={2} />}
        {estado.isError && <Aviso tom="perigo">{mensagemDoErro(estado.error)}</Aviso>}
      </div>
      {estado.isSuccess && (
        <>
          <Resumo estado={estado.data} />
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Exportar estado={estado.data} />
            <Importar estado={estado.data} />
          </div>
          <p className="mt-6 text-sm text-texto-suave">
            Também pelo terminal: <code>npm run sincronizar:exportar</code> e <code>npm run sincronizar:importar</code>. Para importar um
            arquivo de outro lugar: <code>npm run sincronizar:importar -- CAMINHO</code>.
          </p>
        </>
      )}
    </Cartao>
  );
}

function Marco({ marco }: { marco: MarcoDeSincronizacao | null }) {
  if (!marco) return <>Nunca</>;
  return (
    <>
      {dataEHora(marco.em)} <span className="break-all text-texto-suave">({marco.arquivo})</span>
    </>
  );
}

function Resumo({ estado }: { estado: EstadoSincronizacao }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
      <dt className="font-medium">Situação</dt>
      <dd>
        {estado.mudancasNaoExportadas ? <Badge tom="alerta">Mudanças não exportadas</Badge> : <Badge tom="sucesso">Tudo exportado</Badge>}
      </dd>
      <dt className="font-medium">Última exportação</dt>
      <dd className="break-words">
        <Marco marco={estado.ultimaExportacao} />
      </dd>
      <dt className="font-medium">Última importação</dt>
      <dd className="break-words">
        <Marco marco={estado.ultimaImportacao} />
      </dd>
      <dt className="font-medium">Pasta</dt>
      <dd className="break-words">
        {estado.pasta ? (
          <code className="break-all">{estado.pasta}</code>
        ) : (
          <>
            Não configurada. Os pacotes vão para os downloads do navegador. Para usar uma pasta do Google Drive, defina{' '}
            <code>PASTA_SINCRONIZACAO</code> no <code>.env</code>.
          </>
        )}
      </dd>
    </dl>
  );
}

function Exportar({ estado }: { estado: EstadoSincronizacao }) {
  const titulo = useId();
  const cliente = useQueryClient();
  const [senha, setSenha] = useState('');
  const [repetida, setRepetida] = useState('');
  const [erros, setErros] = useState<{ senha?: string; repetida?: string }>({});
  const exportar = useMutation({
    mutationFn: exportarDados,
    onSuccess: (resultado) => {
      if (resultado.conteudo) baixarPacote(resultado.arquivo, resultado.conteudo);
      cliente.setQueryData(CHAVE_SINCRONIZACAO, resultado.estado);
      setSenha('');
      setRepetida('');
    },
  });

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (exportar.isPending) return;
    const novos = {
      ...(senha.length < SENHA_MINIMA && { senha: `Use uma senha com pelo menos ${SENHA_MINIMA} caracteres.` }),
      ...(repetida !== senha && { repetida: 'As duas senhas estão diferentes.' }),
    };
    setErros(novos);
    if (Object.keys(novos).length > 0) return;
    exportar.mutate({ senha, salvarNaPasta: estado.pasta !== null });
  }

  return (
    <form onSubmit={enviar} noValidate aria-labelledby={titulo} className="grid content-start gap-3">
      <h3 id={titulo} className="text-lg">
        Exportar deste computador
      </h3>
      <Campo
        nome="senha-exportar"
        rotulo="Senha do pacote"
        ajuda={`Pelo menos ${SENHA_MINIMA} caracteres. Sem ela, o pacote não abre.`}
        erro={erros.senha}
      >
        {(atributos) => (
          <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} {...atributos} />
        )}
      </Campo>
      <Campo nome="senha-repetida" rotulo="Repita a senha" erro={erros.repetida}>
        {(atributos) => (
          <input
            type="password"
            autoComplete="new-password"
            value={repetida}
            onChange={(e) => setRepetida(e.target.value)}
            {...atributos}
          />
        )}
      </Campo>
      <div>
        <Botao type="submit" aria-disabled={exportar.isPending}>
          {exportar.isPending ? 'Exportando...' : estado.pasta ? 'Exportar para a pasta' : 'Exportar e baixar'}
        </Botao>
      </div>
      <div aria-live="polite">
        {exportar.isError && <Aviso tom="perigo">{mensagemDoErro(exportar.error)}</Aviso>}
        {exportar.isSuccess && (
          <Aviso tom="sucesso">
            {exportar.data.caminho ? `Pacote gravado em ${exportar.data.caminho}.` : `Pacote baixado: ${exportar.data.arquivo}.`}
          </Aviso>
        )}
      </div>
    </form>
  );
}

function Importar({ estado }: { estado: EstadoSincronizacao }) {
  const titulo = useId();
  const cliente = useQueryClient();
  const recente = estado.pacoteMaisRecente;
  const [origem, setOrigem] = useState<'pasta' | 'arquivo'>(recente ? 'pasta' : 'arquivo');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senha, setSenha] = useState('');
  const [substituir, setSubstituir] = useState(false);
  const [erros, setErros] = useState<{ arquivo?: string; senha?: string }>({});
  const importar = useMutation({
    mutationFn: async () =>
      importarDados({
        senha,
        substituir,
        origem:
          origem === 'pasta' || !arquivo
            ? { tipo: 'pasta' }
            : { tipo: 'arquivo', nome: arquivo.name, conteudo: await lerComoBase64(arquivo) },
      }),
    onSuccess: async (resultado) => {
      setSenha('');
      setSubstituir(false);
      cliente.setQueryData(CHAVE_SINCRONIZACAO, resultado.estado);
      // Tudo mudou: as outras telas buscam de novo.
      await cliente.invalidateQueries({ predicate: (consulta) => consulta.queryKey[0] !== CHAVE_SINCRONIZACAO[0] });
    },
  });
  const recusado = importar.error instanceof ErroDaApi && RECUSAS.has(importar.error.codigo);

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (importar.isPending) return;
    const novos = {
      ...(origem === 'arquivo' && !arquivo && { arquivo: 'Escolha o pacote .radar.' }),
      ...(senha === '' && { senha: 'Digite a senha do pacote.' }),
    };
    setErros(novos);
    if (Object.keys(novos).length > 0) return;
    importar.mutate();
  }

  return (
    <form onSubmit={enviar} noValidate aria-labelledby={titulo} className="grid content-start gap-3">
      <h3 id={titulo} className="text-lg">
        Importar para este computador
      </h3>
      <fieldset className="grid gap-2">
        <legend className="font-medium">Pacote</legend>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name="origem"
            className="mt-1.5"
            checked={origem === 'pasta'}
            disabled={!recente}
            onChange={() => setOrigem('pasta')}
          />
          <span>
            {recente ? (
              <>
                O mais novo da pasta: {recente.arquivo} <span className="text-texto-suave">({dataEHora(recente.modificadoEm)})</span>
              </>
            ) : (
              <span className="text-texto-suave">Nenhum pacote na pasta.</span>
            )}
          </span>
        </label>
        <label className="flex items-start gap-2">
          <input type="radio" name="origem" className="mt-1.5" checked={origem === 'arquivo'} onChange={() => setOrigem('arquivo')} />
          <span>Escolher um arquivo</span>
        </label>
      </fieldset>
      {origem === 'arquivo' && (
        <Campo nome="pacote" rotulo="Arquivo do pacote" ajuda="O arquivo .radar exportado do outro computador." erro={erros.arquivo}>
          {(atributos) => <input type="file" accept=".radar" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} {...atributos} />}
        </Campo>
      )}
      <Campo nome="senha-importar" rotulo="Senha do pacote" erro={erros.senha}>
        {(atributos) => (
          <input type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} {...atributos} />
        )}
      </Campo>
      {(recusado || substituir) && (
        <label className="flex items-start gap-2 rounded-campo border border-perigo p-3">
          <input type="checkbox" className="mt-1.5" checked={substituir} onChange={(e) => setSubstituir(e.target.checked)} />
          <span>Descartar as mudanças deste computador. Antes, o banco atual vai para um backup em dados/backups.</span>
        </label>
      )}
      <div>
        <Botao type="submit" variante={substituir ? 'perigo' : 'secundario'} aria-disabled={importar.isPending}>
          {importar.isPending ? 'Importando...' : 'Importar'}
        </Botao>
      </div>
      <div aria-live="polite">
        {importar.isError && <Aviso tom={recusado ? 'alerta' : 'perigo'}>{mensagemDoErro(importar.error)}</Aviso>}
        {importar.isSuccess && (
          <Aviso tom="sucesso">
            {importar.data.jaEstavaIgual
              ? 'Os seus dados já eram iguais aos do pacote. Nada foi trocado.'
              : `Importado: ${importar.data.arquivo}, exportado em ${dataEHora(importar.data.exportadoEm)}. O banco de antes ficou em ${importar.data.backup ?? 'dados/backups'}.`}
          </Aviso>
        )}
      </div>
    </form>
  );
}
