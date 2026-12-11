import { useEffect, useState } from 'react';
import { Bell, BellOff, ClipboardCheck, Send } from 'lucide-react';
import { useStore } from '../lib/store';
import { disablePush, enablePush, pushState, testPush, type PushState } from '../lib/push';
import { isNative } from '../lib/native/platform';
import { APP_VERSION } from '../lib/native/update';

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
  const review = useStore((s) => s.review);
  const setReview = useStore((s) => s.setReview);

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
          <button className="chip" disabled={busy} onClick={() => run(enablePush, 'Notifications activées')}>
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

      {state !== 'unsupported' && (
        <div className="field review-field">
          <span>Bilan du jour</span>
          <div className="goal-row">
            <button className={`chip ${review.enabled ? 'chip-sel' : ''}`} onClick={() => setReview({ enabled: !review.enabled })} aria-pressed={review.enabled}>
              <ClipboardCheck size={16} strokeWidth={1.5} /> {review.enabled ? 'Activé' : 'Aucun'}
            </button>
            {review.enabled && (
              <input type="time" aria-label="Heure du bilan" value={review.time} onChange={(e) => e.target.value && setReview({ time: e.target.value })} />
            )}
          </div>
          <p className="text-3 small">
            {review.enabled
              ? `Chaque jour à ${review.time.replace(':', ' h ')}, une notification liste les habitudes pas encore remplies et ouvre Aujourd’hui.`
              : 'Une notification chaque jour pour remplir tes habitudes.'}
            {review.enabled && state !== 'on' && ' Active d’abord les notifications.'}
          </p>
        </div>
      )}
      <p className="text-3 small notif-msg">{isNative ? `App Android, version ${APP_VERSION} du ${BUILD_LABEL}` : `Version du ${BUILD_LABEL}`}</p>
    </>
  );
}
