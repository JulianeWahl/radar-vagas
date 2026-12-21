import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './componentes/Layout';
import './estilos/index.css';
import { AdicionarVaga } from './paginas/AdicionarVaga';
import { Inicio } from './paginas/Inicio';
import { NaoEncontrada } from './paginas/NaoEncontrada';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('O elemento #raiz não existe no index.html.');

const cliente = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="adicionar" element={<AdicionarVaga />} />
            <Route path="*" element={<NaoEncontrada />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
