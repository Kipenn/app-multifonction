import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import App from './App';
import { startReminderSync } from './lib/push';
import { startRestPush, timersFor } from './lib/workout/restPush';
import { isNative } from './lib/native/platform';
import { startNativeNotifications } from './lib/native/notify';
import { startWidgets } from './lib/native/widgets';
import './styles.css';

// Dans l'app Android, les fichiers sont dans l'APK : pas de service worker
if (!isNative) registerSW({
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
if (isNative) {
  startNativeNotifications(timersFor);
  startWidgets();
}
startRestPush();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
