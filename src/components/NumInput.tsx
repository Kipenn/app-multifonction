import { useEffect, useState } from 'react';

const show = (v: number) => (v ? String(v).replace('.', ',') : '');

/** Champ numérique pour la charge (décimale, virgule acceptée) ou les reps (entier). */
export default function NumInput({
  value, onChange, decimal = false, placeholder, label, className = '',
}: {
  value: number; onChange: (v: number) => void; decimal?: boolean;
  placeholder?: string; label: string; className?: string;
}) {
  const [text, setText] = useState(show(value));
  useEffect(() => {
    // Ne pas écraser « 82, » pendant la saisie
    setText((t) => (Number(t.replace(',', '.')) === value ? t : show(value)));
  }, [value]);

  return (
    <input
      className={`set-input num ${className}`}
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-label={label}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        let t = e.target.value.replace('.', ',');
        t = decimal ? t.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '') : t.replace(/\D/g, '');
        setText(t);
        const v = Number(t.replace(',', '.'));
        onChange(Number.isFinite(v) ? v : 0);
      }}
      onBlur={() => setText(show(value))}
    />
  );
}
