import { useEffect, useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';
import { useStore } from '../lib/store';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../lib/push';

const BUILD_LABEL = new Date(__BUILD_DATE__).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const STATE_TEXT: Record<PushState, string> = {
  unsupported: 'Ce navigateur ne gère pas les notifications. Installe l’app sur l’écran d’accueil puis rouvre-la.',
  denied: 'Les notifications sont bloquées. Autorise-les dans les réglages du téléphone, rubrique Applications, puis Multi.',
  off: 'Active les notifications pour recevoir les rappels réglés sur tes habitudes.',
  on: 'Notifications activées sur cet appareil. Les rappels se règlent dans chaque habitude.',
};

export default function NotificationsSection() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { pushState().then(setState); }, []);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      setMsg(ok);
    } catch (e) {
      // « Failed to fetch » : le service n'a pas pu être joint (réseau, bloqueur, ancienne version)
      if (e instanceof TypeError) setMsg('Impossible de joindre le service de rappels. Vérifie ta connexion et désactive un éventuel bloqueur de publicités, puis réessaie.');
      else setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setState(await pushState());
      setBusy(false);
    }
  };

  if (!state) return null;
  return (
    <>
      <h2 className="section-title">Notifications</h2>
      <p className="text-2 small data-note">{STATE_TEXT[state]}</p>
      <div className="preset-row">
        {state === 'off' && (
          <button className="chip" disabled={busy} onClick={() => run(() => enablePush(useStore.getState().habits), 'Notifications activées')}>
            <Bell size={16} strokeWidth={1.5} /> Activer
          </button>
        )}
        {state === 'on' && (
          <>
            <button className="chip" disabled={busy} onClick={() => run(testPush, 'Notification de test envoyée')}>
              <Send size={16} strokeWidth={1.5} /> Tester
            </button>
            <button className="chip" disabled={busy} onClick={() => run(disablePush, 'Notifications désactivées')}>
              <BellOff size={16} strokeWidth={1.5} /> Désactiver
            </button>
          </>
        )}
      </div>
      {msg && <p className="text-3 small notif-msg">{msg}</p>}
      <p className="text-3 small notif-msg">Version du {BUILD_LABEL}</p>
    </>
  );
}
