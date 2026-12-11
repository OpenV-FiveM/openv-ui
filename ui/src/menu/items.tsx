import type { MenuItem, Rgb } from '@openv/contracts';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { tickerStep } from '../../../src/domain/menu.ts';
import { Select } from '../input/Select.tsx';

type Of<T extends MenuItem['type']> = Extract<MenuItem, { type: T }>;
type Send = (value: unknown) => void;

const rowClass = (disabled?: boolean, extra = '') => `ov-row${disabled ? ' ov-row--disabled' : ''}${extra}`;
const hex = (c: Rgb) => `#${[c.r, c.g, c.b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;

/** The item's current value, reset when the client pushes a new one. */
function useValue<T>(value: T): [T, (v: T) => void] {
  const [state, setState] = useState(value);
  useEffect(() => setState(value), [value]);
  return [state, setState];
}

export function ButtonRow({ item, send }: { item: Of<'button'> | Of<'advanced'> | Of<'back'>; send: Send }) {
  const tone = item.type === 'button' && item.tone ? ` ov-row--${item.tone}` : '';
  return (
    <button type="button" className={rowClass(item.disabled, tone)} onClick={() => send(true)}>
      <span className="ov-row__line">
        <span className="ov-row__label">
          {item.type === 'back' && <ChevronLeft size="1rem" style={{ verticalAlign: '-0.125rem' }} />}
          {item.label}
        </span>
        {item.type === 'advanced' && <span className="ov-row__secondary">{item.secondary}</span>}
      </span>
    </button>
  );
}

export function SubmenuRow({ item, enter }: { item: Of<'submenu'>; enter: () => void }) {
  return (
    <button type="button" className={rowClass(item.disabled)} onClick={enter}>
      <span className="ov-row__line">
        <span className="ov-row__label">{item.label}</span>
        <ChevronRight size="1.125rem" />
      </span>
    </button>
  );
}

export function CheckboxRow({ item, send }: { item: Of<'checkbox'>; send: Send }) {
  const [checked, setChecked] = useValue(item.checked);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={rowClass(item.disabled)}
      onClick={() => {
        setChecked(!checked);
        send(!checked);
      }}
    >
      <span className="ov-row__line">
        <span className="ov-row__label">{item.label}</span>
        <span className={`ov-check${checked ? ' ov-check--on' : ''}`}>
          {checked && <Check size="0.875rem" />}
        </span>
      </span>
    </button>
  );
}

/** Sandbox's slider: drag, then confirm with the check mark. */
export function SliderRow({ item, send }: { item: Of<'slider'>; send: Send }) {
  const [value, setValue] = useState(item.value);
  const [saved, setSaved] = useValue(item.value);
  useEffect(() => setValue(item.value), [item.value]);
  return (
    <div className={rowClass(item.disabled)}>
      <div className="ov-row__line">
        <span className="ov-row__label">{item.label}</span>
        <span className="ov-row__secondary">
          {value}
          {value !== saved && (
            <button
              type="button"
              className="ov-row__icon-button"
              aria-label="Apply"
              onClick={() => {
                setSaved(value);
                send(value);
              }}
            >
              <Check size="1rem" />
            </button>
          )}
        </span>
      </div>
      <input
        className="ov-range"
        type="range"
        min={item.min}
        max={item.max}
        step={item.step ?? 1}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
      />
    </div>
  );
}

export function TickerRow({ item, send }: { item: Of<'ticker'>; send: Send }) {
  const [value, setValue] = useValue(item.value);
  const move = (by: 1 | -1) => {
    const next = tickerStep(value, item.min, item.max, by);
    setValue(next);
    send(next);
  };
  return (
    <div className={rowClass(item.disabled)}>
      <span className="ov-row__label">{item.label}</span>
      <div className="ov-row__line">
        <button type="button" className="ov-row__icon-button" aria-label="Previous" onClick={() => move(-1)}>
          <ChevronLeft size="1.25rem" />
        </button>
        <span className="ov-ticker__value">{item.choices?.[value - item.min] ?? value}</span>
        <button type="button" className="ov-row__icon-button" aria-label="Next" onClick={() => move(1)}>
          <ChevronRight size="1.25rem" />
        </button>
      </div>
    </div>
  );
}

/** An in-page colour picker (no native popup): red, green and blue, applied with the check mark. */
export function ColorPickerRow({ item, send }: { item: Of<'colorPicker'>; send: Send }) {
  const [color, setColor] = useState(item.value);
  const [saved, setSaved] = useValue(item.value);
  useEffect(() => setColor(item.value), [item.value]);
  const changed = hex(color) !== hex(saved);
  return (
    <div className={rowClass(item.disabled)}>
      <div className="ov-row__line">
        <span className="ov-swatch" style={{ background: hex(color), cursor: 'default' }} />
        <span className="ov-row__secondary">
          {hex(color).toUpperCase()}
          {changed && (
            <button
              type="button"
              className="ov-row__icon-button"
              aria-label="Apply"
              onClick={() => {
                setSaved(color);
                send(color);
              }}
            >
              <Check size="1rem" />
            </button>
          )}
        </span>
      </div>
      {(['r', 'g', 'b'] as const).map((channel) => (
        <label className="ov-rgb" key={channel}>
          {channel.toUpperCase()}
          <input
            className="ov-range"
            type="range"
            min={0}
            max={255}
            value={color[channel]}
            onChange={(e) => setColor({ ...color, [channel]: Number(e.target.value) })}
          />
          <span>{color[channel]}</span>
        </label>
      ))}
    </div>
  );
}

export function ColorListRow({ item, send }: { item: Of<'colorList'>; send: Send }) {
  const [value, setValue] = useValue(item.value);
  return (
    <div className={rowClass(item.disabled)}>
      <div className="ov-row__line">
        <span className="ov-row__label">{item.label ?? 'Colour'}</span>
        <span className="ov-row__secondary">{item.colors[value]?.label}</span>
      </div>
      <div className="ov-swatches">
        {item.colors.map((c, index) => (
          <button
            type="button"
            key={`${index}-${c.hex}`}
            title={c.label}
            aria-label={c.label}
            className={`ov-swatch${index === value ? ' ov-swatch--active' : ''}`}
            style={{ background: c.hex }}
            onClick={() => {
              setValue(index);
              send(index);
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function InputRow({ item, send }: { item: Of<'input'> | Of<'number'>; send: Send }) {
  const [value, setValue] = useValue(item.value === undefined ? '' : String(item.value));
  return (
    <label className={rowClass(item.disabled)}>
      <span className="ov-row__label">{item.label}</span>
      <input
        className="ov-control"
        type={item.type === 'number' ? 'number' : 'text'}
        maxLength={item.type === 'input' ? item.maxLength : undefined}
        min={item.type === 'number' ? item.min : undefined}
        max={item.type === 'number' ? item.max : undefined}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          if (item.type === 'input') send(next);
          else if (next.trim() !== '' && Number.isFinite(Number(next))) send(Number(next));
        }}
      />
    </label>
  );
}

export function SelectRow({ item, send }: { item: Of<'select'>; send: Send }) {
  const [value, setValue] = useValue(item.value);
  return (
    <div className={rowClass(item.disabled)}>
      <span className="ov-row__label">{item.label}</span>
      <Select
        id={item.id}
        value={value}
        options={item.options}
        onChange={(next) => {
          setValue(next);
          send(next);
        }}
      />
    </div>
  );
}

export function TextRow({ item }: { item: Of<'text'> }) {
  const styles = (item.style ?? []).map((s) => ` ov-text--${s}`).join('');
  return <div className={`ov-text${styles}`}>{item.text}</div>;
}
