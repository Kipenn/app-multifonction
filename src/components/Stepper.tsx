import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/** Compteur − / + dont la valeur centrale peut aussi être saisie au clavier. */
export default function Stepper({
  value, min = 0, onChange, className = '',
}: { value: number; min?: number; onChange: (v: number) => void; className?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  return (
    <div className={`stepper ${className}`}>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Moins">
        <Minus size={16} strokeWidth={1.5} />
      </button>
      <input
        className="stepper-val"
        inputMode="numeric"
        aria-label="Valeur"
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, '');
          setText(t);
          if (t !== '') onChange(Math.max(min, Number(t)));
        }}
        onBlur={() => setText(String(value))}
      />
      <button onClick={() => onChange(value + 1)} aria-label="Plus">
        <Plus size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}
