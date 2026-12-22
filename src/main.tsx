import '@/styles/index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';
import { AppErrorBoundary } from '@/app/ErrorScreens';
import { listenForInstall } from '@/state/installStore';

listenForInstall();
if (import.meta.env.DEV) void import('@/dev/demoData').then(({ seedDemo }) => seedDemo());

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
