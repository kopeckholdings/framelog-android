import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const rootEl = document.getElementById('root');

if (rootEl) {
  let mounted = false;

  const renderFatalFallback = (message: string) => {
    if (mounted) return;
    rootEl.textContent = '';
    const wrapper = document.createElement('div');
    wrapper.className =
      'min-h-screen bg-[#0C0E13] text-[#F1F5F9] flex items-center justify-center p-6';
    const card = document.createElement('div');
    card.className =
      'max-w-md w-full rounded-xl bg-[#131720] border border-[#232938] p-6 space-y-4';
    const title = document.createElement('h1');
    title.className = 'text-lg font-bold text-[#F8FAFC]';
    title.textContent = 'FrameLog failed to start';
    const body = document.createElement('p');
    body.className = 'text-xs text-[#94A3B8] break-words';
    body.textContent = message;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'px-4 py-2 text-xs font-semibold bg-amber-400 text-[#0C0E13] rounded-lg';
    btn.textContent = 'Reload App';
    btn.onclick = () => window.location.reload();
    card.append(title, body, btn);
    wrapper.appendChild(card);
    rootEl.appendChild(wrapper);
  };

  window.addEventListener('error', (event) => {
    renderFatalFallback(event.message || 'Startup script error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason as { message?: string } | undefined;
    renderFatalFallback(reason?.message || 'Unhandled startup error');
  });

  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
  mounted = true;
}
