// Réception des rappels envoyés par le service Multi (chargé par le service worker)
// Pour les habitudes quantitatives, la notification porte un bouton « +25 cl » qui ajoute
// sans ouvrir l'app : l'ajout est mis en file dans IndexedDB (voir src/lib/quick.ts).

const QUICK_DB = 'multi-quick';
const QUICK_STORE = 'kv';

function quickDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(QUICK_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(QUICK_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const fr = (v) => v.toLocaleString('fr-FR');

/** État du jour d'une habitude d'après le dernier instantané laissé par l'app */
async function quickHabit(id) {
  if (!id) return null;
  try {
    const db = await quickDb();
    const snap = await new Promise((resolve, reject) => {
      const req = db.transaction(QUICK_STORE).objectStore(QUICK_STORE).get('snapshot');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    const h = snap && snap.habits && snap.habits[id];
    if (!h) return null;
    return { ...h, value: snap.date === todayKey() ? h.value : 0 };
  } catch (e) {
    return null;
  }
}

/** Ajoute à la file et met à jour l'instantané, en une transaction */
async function quickAdd(id, amount) {
  const db = await quickDb();
  const date = todayKey();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(QUICK_STORE, 'readwrite');
    const st = tx.objectStore(QUICK_STORE);
    const q = st.get('queue');
    q.onsuccess = () => st.put([...(q.result || []), { habitId: id, date, amount }], 'queue');
    const s = st.get('snapshot');
    s.onsuccess = () => {
      const snap = s.result;
      if (!snap || !snap.habits[id]) return;
      if (snap.date !== date) {
        snap.date = date;
        for (const k of Object.keys(snap.habits)) snap.habits[k].value = 0;
      }
      snap.habits[id].value += amount;
      st.put(snap, 'snapshot');
    };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function progressText(h) {
  return h.target > 0 ? `${fr(h.value)}/${fr(h.target)} ${h.unit} aujourd’hui` : `${fr(h.value)} ${h.unit} aujourd’hui`;
}

async function showReminder(data, h, silent) {
  const options = {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    tag: data.tag,
    renotify: !silent && Boolean(data.tag),
    silent: Boolean(silent),
    data: { url: data.url || './', title: data.title, body: data.body, tag: data.tag },
  };
  if (h) {
    options.body = [data.body, progressText(h)].filter(Boolean).join(' · ');
    options.actions = [{ action: 'add', title: `+${fr(h.step)} ${h.unit}` }];
  }
  return self.registration.showNotification(data.title || 'Multi', options);
}

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: event.data && event.data.text() }; }
  event.waitUntil(quickHabit(data.tag).then((h) => showReminder(data, h, false)));
});

self.addEventListener('notificationclick', (event) => {
  const n = event.notification;
  const d = n.data || {};
  n.close();

  if (event.action === 'add') {
    event.waitUntil((async () => {
      const before = await quickHabit(d.tag);
      if (!before) return;
      await quickAdd(d.tag, before.step);
      // La notification reste affichée avec le nouveau total : on peut appuyer encore
      await showReminder(d, await quickHabit(d.tag), true);
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of list) c.postMessage({ type: 'quick-queue' });
    })());
    return;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow(d.url || './');
    }),
  );
});
