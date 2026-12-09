import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import App from './App';
import { startReminderSync } from './lib/push';
import { startRestPush } from './lib/workout/restPush';
import './styles.css';

registerSW({
  immediate: true,
  // Vérifie les mises à jour à l'ouverture, au retour sur l'app et toutes les heures
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => reg.update().catch(() => undefined);
    check();
    setInterval(check, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  },
});

startReminderSync();
startRestPush();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
