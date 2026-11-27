import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { Editor } from './app/App';
import { HelpPage } from './pages/HelpPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { useLang } from './i18n';

document.documentElement.lang = useLang.getState().lang;

const path = window.location.pathname.replace(/\/+$/, '');
const Page = path === '/help' ? HelpPage : path === '/privacy' ? PrivacyPage : Editor;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);

// Офлайн-режим: после первой загрузки редактор открывается без интернета
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[kidcode] service worker:', e));
  };
  // Модуль может выполниться уже после события load — тогда регистрируем сразу
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
}
