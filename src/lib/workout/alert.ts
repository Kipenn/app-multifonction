/** Bip (Web Audio, sans fichier) et vibration à la fin du repos. */

let ctx: AudioContext | null = null;

/** À appeler pendant un geste de l'utilisateur : iOS n'autorise le son qu'après un toucher. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function beep(at: number, freq: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + 0.2);
}

export function restOver() {
  if (ctx) {
    const t = ctx.currentTime + 0.01;
    beep(t, 880);
    beep(t + 0.28, 880);
    beep(t + 0.56, 1320);
  }
  if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);
}
