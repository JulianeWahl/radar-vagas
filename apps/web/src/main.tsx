import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createRoutesFromElements, Route } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Layout } from './componentes/Layout';
import { ErroNaTela } from './paginas/ErroNaTela';
import './estilos/index.css';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('O elemento #raiz não existe no index.html.');

const cliente = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// Cada tela vira um arquivo à parte, baixado só quando é aberta: o carregamento inicial fica menor.
function tela(carregar: () => Promise<ComponentType>) {
  return async () => ({ Component: await carregar() });
}

// Aparece só na primeira visita, enquanto o arquivo da tela baixa.
function AbrindoTela() {
  return <p className="p-4">Carregando...</p>;
}

// Este roteador permite avisar antes de sair de um formulário com mudanças.
const rotas = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />} HydrateFallback={AbrindoTela}>
      {/* Sem caminho: só põe a tela de erro em volta das telas, para o menu continuar visível. */}
      <Route ErrorBoundary={ErroNaTela}>
        <Route index lazy={tela(() => import('./paginas/Top').then((m) => m.Top))} />
        <Route path="fila" lazy={tela(() => import('./paginas/Fila').then((m) => m.Fila))} />
        <Route path="analisar" lazy={tela(() => import('./paginas/AnalisarVaga').then((m) => m.AnalisarVaga))} />
        <Route path="adicionar" lazy={tela(() => import('./paginas/AdicionarVaga').then((m) => m.AdicionarVaga))} />
        <Route path="candidaturas" lazy={tela(() => import('./paginas/Candidaturas').then((m) => m.Candidaturas))} />
        <Route path="candidaturas/:id" lazy={tela(() => import('./paginas/Candidatura').then((m) => m.Candidatura))} />
        <Route path="empresas" lazy={tela(() => import('./paginas/Empresas').then((m) => m.Empresas))} />
        <Route path="perfil" lazy={tela(() => import('./paginas/Perfil').then((m) => m.Perfil))} />
        <Route path="quem-respondeu" lazy={tela(() => import('./paginas/QuemRespondeu').then((m) => m.QuemRespondeu))} />
        <Route path="vagas/:id" lazy={tela(() => import('./paginas/Detalhe').then((m) => m.Detalhe))} />
        <Route path="vagas/:id/editar" lazy={tela(() => import('./paginas/EditarVaga').then((m) => m.EditarVaga))} />
        <Route path="design-system" lazy={tela(() => import('./paginas/DesignSystem').then((m) => m.DesignSystem))} />
        <Route path="sistema" lazy={tela(() => import('./paginas/Sistema').then((m) => m.Sistema))} />
        <Route path="*" lazy={tela(() => import('./paginas/NaoEncontrada').then((m) => m.NaoEncontrada))} />
      </Route>
    </Route>,
  ),
);

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      <RouterProvider router={rotas} />
    </QueryClientProvider>
  </StrictMode>,
);
