import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { SessaoProvider } from './features/identidade/sessao-context';
import { App } from './shared/core/app';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento raiz ausente.');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <SessaoProvider>
        <App />
      </SessaoProvider>
    </BrowserRouter>
  </StrictMode>,
);
