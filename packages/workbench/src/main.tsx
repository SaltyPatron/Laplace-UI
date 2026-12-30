import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@laplace/tokens/layers.css';
import '@laplace/tokens/tokens.css';
import { ThemeProvider } from '@laplace/ui';
import { WorkbenchApp } from './WorkbenchApp.js';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <WorkbenchApp />
    </ThemeProvider>
  </StrictMode>,
);
