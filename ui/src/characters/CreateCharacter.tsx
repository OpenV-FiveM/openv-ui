import type { CharacterSummary, Gender } from '@openv/contracts';
import { useState, type FormEvent } from 'react';
import { composeDob, failureMessage, MONTH_NAMES } from '../../../src/domain/characters.ts';
import '../input/input.css';
import { Select } from '../input/Select.tsx';
import { Button } from '../kit/Button.tsx';
import { ask } from './ask.ts';

const MONTHS = MONTH_NAMES.map((label, i) => ({ value: String(i + 1), label }));

/** Sandbox's create form: names, date of birth and gender. The server checks the names and the age rules. */
export function CreateCharacter({
  done,
  cancel,
}: {
  done: (c: CharacterSummary) => void;
  cancel: () => void;
}) {
  const [form, setForm] = useState({ firstName: '', lastName: '', day: '', month: '', year: '' });
  const [gender, setGender] = useState<Gender>('male');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (field: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const dob = composeDob(Number(form.day), Number(form.month), Number(form.year));
    if (form.firstName.trim().length < 2 || form.lastName.trim().length < 2)
      return setError('Enter a first and last name (at least 2 letters)');
    if (!dob) return setError('Enter a real date of birth');
    setBusy(true);
    const result = await ask('characters:create', {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      dob,
      gender,
    });
    setBusy(false);
    if (result.ok) done(result.value);
    else setError(failureMessage(result.reason));
  };

  return (
    <form className="ov-create ov-panel ov-input" onSubmit={(e) => void submit(e)}>
      <div className="ov-input__title ov-display">New character</div>
      <div className="ov-create__row">
        <label className="ov-field">
          <span className="ov-field__label">First name</span>
          <input
            className="ov-control"
            maxLength={20}
            autoFocus
            value={form.firstName}
            onChange={(e) => set('firstName')(e.target.value.replace(/\s/g, ''))}
          />
        </label>
        <label className="ov-field">
          <span className="ov-field__label">Last name</span>
          <input
            className="ov-control"
            maxLength={20}
            value={form.lastName}
            onChange={(e) => set('lastName')(e.target.value.replace(/\s/g, ''))}
          />
        </label>
      </div>
      <div className="ov-field">
        <span className="ov-field__label">Date of birth</span>
        <div className="ov-create__dob">
          <input
            className="ov-control"
            type="number"
            placeholder="Day"
            min={1}
            max={31}
            value={form.day}
            onChange={(e) => set('day')(e.target.value)}
          />
          <Select
            id="ov-dob-month"
            value={form.month}
            options={MONTHS}
            placeholder="Month"
            onChange={set('month')}
          />
          <input
            className="ov-control"
            type="number"
            placeholder="Year"
            value={form.year}
            onChange={(e) => set('year')(e.target.value)}
          />
        </div>
      </div>
      <div className="ov-field">
        <span className="ov-field__label">Gender</span>
        <div className="ov-create__row">
          {(['male', 'female'] as const).map((g) => (
            <Button key={g} variant={gender === g ? 'selected' : 'default'} onClick={() => setGender(g)}>
              {g === 'male' ? 'Male' : 'Female'}
            </Button>
          ))}
        </div>
      </div>
      {error && <div className="ov-chars__error">{error}</div>}
      <div className="ov-create__actions">
        <Button variant="primary" type="submit" disabled={busy}>
          Create
        </Button>
        <Button onClick={cancel}>Back</Button>
      </div>
    </form>
  );
}
