import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@laplace/tokens/layers.css';
import '@laplace/tokens/tokens.css';
import { ThemeProvider } from '@laplace/ui';
import { AdminApp } from './AdminApp.js';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <BrowserRouter basename="/admin">
        <AdminApp />
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
