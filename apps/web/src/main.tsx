import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createRoutesFromElements, Route } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Layout } from './componentes/Layout';
import './estilos/index.css';
import { AdicionarVaga } from './paginas/AdicionarVaga';
import { Candidatura } from './paginas/Candidatura';
import { Candidaturas } from './paginas/Candidaturas';
import { Detalhe } from './paginas/Detalhe';
import { EditarVaga } from './paginas/EditarVaga';
import { Empresas } from './paginas/Empresas';
import { Fila } from './paginas/Fila';
import { NaoEncontrada } from './paginas/NaoEncontrada';
import { Perfil } from './paginas/Perfil';
import { QuemRespondeu } from './paginas/QuemRespondeu';
import { Sistema } from './paginas/Sistema';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('O elemento #raiz não existe no index.html.');

const cliente = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// Este roteador permite avisar antes de sair de um formulário com mudanças.
const rotas = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />}>
      <Route index element={<Fila />} />
      <Route path="adicionar" element={<AdicionarVaga />} />
      <Route path="candidaturas" element={<Candidaturas />} />
      <Route path="candidaturas/:id" element={<Candidatura />} />
      <Route path="empresas" element={<Empresas />} />
      <Route path="perfil" element={<Perfil />} />
      <Route path="quem-respondeu" element={<QuemRespondeu />} />
      <Route path="vagas/:id" element={<Detalhe />} />
      <Route path="vagas/:id/editar" element={<EditarVaga />} />
      <Route path="sistema" element={<Sistema />} />
      <Route path="*" element={<NaoEncontrada />} />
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
