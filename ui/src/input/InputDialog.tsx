import type { InputField, InputOptions } from '@openv/contracts';
import { useState, type FormEvent } from 'react';
import { Button } from '../kit/Button.tsx';
import { KeyHints } from '../kit/KeyHints.tsx';
import '../confirm/confirm.css';
import './input.css';
import { Select } from './Select.tsx';

type Draft = Record<string, string>;

/** The page's own hint before submitting; the client checks the answers again (the page is never trusted). */
function problem(field: InputField, raw: string): string | null {
  if (field.disabled) return null;
  if (raw.trim() === '') return field.required ? 'Required' : null;
  if (field.type === 'number') {
    const n = Number(raw);
    if (!Number.isFinite(n)) return 'Enter a number';
    if (!field.decimals && !Number.isInteger(n)) return 'Enter a whole number';
    if (field.min !== undefined && n < field.min) return `At least ${field.min}`;
    if (field.max !== undefined && n > field.max) return `At most ${field.max}`;
  }
  return null;
}

/** Sandbox's input dialog: a title, a label and up to eight fields. */
export function InputDialog({
  options,
  answer,
  cancel,
}: {
  options: InputOptions;
  answer: (values: Record<string, string>) => void;
  cancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(options.fields.map((f) => [f.id, f.value === undefined ? '' : String(f.value)])),
  );
  const [tried, setTried] = useState(false);
  const problems = Object.fromEntries(options.fields.map((f) => [f.id, problem(f, draft[f.id] ?? '')]));
  const set = (id: string, value: string) => setDraft((d) => ({ ...d, [id]: value }));

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    answer(draft);
  };

  return (
    <div className="ov-scrim ov-interactive">
      <form className="ov-input ov-panel" onSubmit={submit} role="dialog" aria-modal="true">
        <div className="ov-input__title ov-display">{options.title}</div>
        {options.label && <div className="ov-input__label">{options.label}</div>}
        {options.fields.map((field, index) => {
          const error = tried ? problems[field.id] : null;
          const common = {
            id: `ov-field-${field.id}`,
            disabled: field.disabled,
            placeholder: field.placeholder,
            autoFocus: index === 0 && !field.disabled,
            className: `ov-control${error ? ' ov-control--invalid' : ''}`,
            value: draft[field.id] ?? '',
          };
          return (
            <label className="ov-field" key={field.id} htmlFor={common.id}>
              {field.label && <span className="ov-field__label">{field.label}</span>}
              {field.type === 'select' ? (
                <Select
                  id={common.id}
                  value={common.value}
                  options={field.options ?? []}
                  placeholder={field.placeholder}
                  disabled={field.disabled}
                  invalid={Boolean(error)}
                  onChange={(value) => set(field.id, value)}
                />
              ) : field.type === 'multiline' ? (
                <textarea
                  {...common}
                  maxLength={field.maxLength ?? 1000}
                  onChange={(e) => set(field.id, e.target.value)}
                />
              ) : (
                <input
                  {...common}
                  type={field.type === 'number' ? 'number' : 'text'}
                  min={field.min}
                  max={field.max}
                  step={field.decimals ? 'any' : 1}
                  maxLength={field.type === 'text' ? (field.maxLength ?? 255) : undefined}
                  onChange={(e) => set(field.id, e.target.value)}
                />
              )}
              {error && <span className="ov-field__error">{error}</span>}
            </label>
          );
        })}
        <div className="ov-input__actions">
          <Button variant="primary" type="submit">
            {options.submit ?? 'Submit'}
          </Button>
          <Button onClick={cancel}>{options.cancel ?? 'Cancel'}</Button>
        </div>
        <div className="ov-input__keys">
          <KeyHints
            keys={[
              { cap: 'Enter', label: 'Submit' },
              { cap: 'Esc', label: 'Cancel' },
            ]}
          />
        </div>
      </form>
    </div>
  );
}
