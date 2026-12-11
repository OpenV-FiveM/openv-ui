import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

/** An in-page select (docs/03 §A.5 rule 6: no native popups in NUI). */
export function Select({
  id,
  value,
  options,
  placeholder,
  disabled,
  invalid,
  onChange,
}: {
  id: string;
  value: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.value === value);
  const classes = `ov-control ov-select__value${open ? ' ov-control--open' : ''}${invalid ? ' ov-control--invalid' : ''}`;
  return (
    <div className="ov-select">
      <button id={id} type="button" className={classes} disabled={disabled} onClick={() => setOpen(!open)}>
        <span className={chosen ? '' : 'ov-select__placeholder'}>
          {chosen?.label ?? placeholder ?? 'Choose…'}
        </span>
        <ChevronDown size="1rem" />
      </button>
      {open && (
        <div className="ov-select__list" role="listbox">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={`ov-select__option${o.value === value ? ' ov-select__option--active' : ''}`}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
