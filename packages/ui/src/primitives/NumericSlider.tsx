import { useId, useState } from 'react';
import clsx from 'clsx';
import { snapNumericValue } from '../lib/controls.js';
import { Input } from './Input.js';
import styles from './NumericSlider.module.css';

export { snapNumericValue };

export interface NumericSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/**
 * Paired range slider + exact numeric input sharing one canonical value, step, and reachable endpoints.
 */
export function NumericSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  disabled,
  onChange,
}: NumericSliderProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(value);

  function commit(text: string) {
    setDraft(null);
    const parsed = Number(text);
    if (!text.trim() || !Number.isFinite(parsed)) return;
    onChange(snapNumericValue(parsed, min, max, step));
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <label htmlFor={`${id}-num`} className={styles.label}>
          {label}
        </label>
        <span className={styles.bounds}>
          {min}–{max}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <div className={styles.controls}>
        <input
          id={`${id}-range`}
          type="range"
          className={styles.range}
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            setDraft(null);
            onChange(snapNumericValue(Number(e.target.value), min, max, step));
          }}
        />
        <Input
          id={`${id}-num`}
          type="number"
          inputMode="decimal"
          className={clsx(styles.number)}
          min={min}
          max={max}
          step={step}
          value={shown}
          disabled={disabled}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            const parsed = Number(text);
            if (text.trim() && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }}
          onBlur={() => {
            if (draft !== null) commit(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && draft !== null) commit(draft);
            if (e.key === 'Escape') setDraft(null);
          }}
        />
      </div>
    </div>
  );
}
