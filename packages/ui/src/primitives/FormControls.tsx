import { useRef, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';
import { Button } from './Button.js';
import styles from './FormControls.module.css';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options?: SelectOption[];
}

export function Select({ className, options, children, ...rest }: SelectProps) {
  return (
    <select className={clsx(styles.select, className)} {...rest}>
      {options
        ? options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))
        : children}
    </select>
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  mono?: boolean;
}

export function TextArea({ mono, className, ...rest }: TextAreaProps) {
  return <textarea className={clsx(styles.textarea, mono && styles.mono, className)} {...rest} />;
}

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <label className={clsx(styles.switchLabel, disabled && styles.disabled)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={clsx(styles.switchTrack, checked && styles.switchOn)}
        onClick={() => onChange(!checked)}
      >
        <span className={styles.switchThumb} aria-hidden="true" />
      </button>
      <span>{label}</span>
    </label>
  );
}

export interface FilePickerButtonProps {
  label: string;
  icon?: ReactNode;
  multiple?: boolean;
  accept?: string;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  onFiles: (files: FileList) => void;
}

export function FilePickerButton({
  label,
  icon,
  multiple = true,
  accept,
  disabled = false,
  variant = 'primary',
  size = 'sm',
  onFiles,
}: FilePickerButtonProps) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <Button type="button" variant={variant} size={size} icon={icon} disabled={disabled} onClick={() => ref.current?.click()}>
        {label}
      </Button>
      <input
        ref={ref}
        type="file"
        multiple={multiple}
        accept={accept}
        hidden
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}
