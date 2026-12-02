import { useEffect, useState } from 'react';
import { clock } from '../lib/workout/format';

/** « 1:30 » ou « 90 » -> 90 secondes */
export function parseDuration(t: string): number {
  const m = t.match(/^(\d*):(\d{0,2})$/);
  if (m) return Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return Number(t.replace(/\D/g, '')) || 0;
}

/** Champ de durée : on tape « 1:30 » ou un nombre de secondes, affiché en m:ss. */
export default function DurationInput({
  value, onChange, placeholder, label,
}: { value: number; onChange: (sec: number) => void; placeholder?: string; label: string }) {
  const show = (v: number) => (v ? clock(v) : '');
  const [text, setText] = useState(show(value));
  useEffect(() => setText((t) => (parseDuration(t) === value ? t : show(value))), [value]);

  return (
    <input
      className="set-input num"
      inputMode="numeric"
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d:]/g, '').replace(/:(?=.*:)/g, '');
        setText(t);
        onChange(parseDuration(t));
      }}
      onBlur={() => setText(show(value))}
    />
  );
}
