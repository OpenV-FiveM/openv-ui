import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UiPushes } from '../../../src/shared/protocol.ts';
import { onPush, request } from '../nui.ts';
import './screen.css';

type Offer = UiPushes['screen:spawn'];

/**
 * The spawn screen on the bus stop poster (Sandbox `sandbox-tickets`), in OpenV's look. It runs in its own browser
 * (a DUI) drawn onto the poster; the scene resource moves the cursor, and the requests go to the same character
 * handlers as the character screen.
 */
export function SpawnScreen() {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const off = onPush('screen:spawn', setOffer);
    void request('screen:ready', {});
    return off;
  }, []);

  const go = async (spawnPointId: string) => {
    if (busy) return;
    setBusy(true);
    const result = await request('characters:spawn', { spawnPointId });
    if (!result?.ok) {
      setBusy(false);
      setError('That stop isn’t available. Pick another.');
    }
  };

  const back = async () => {
    if (busy) return;
    setBusy(true);
    await request('characters:deselect', {});
  };

  return (
    <div className="ov-stop ov-interactive">
      <header className="ov-stop__head">
        <div className="ov-stop__brand ov-display">Los Santos Transit</div>
        <div className="ov-stop__title ov-display">Choose your stop</div>
        {offer?.name && <div className="ov-stop__who">Ticket for {offer.name}</div>}
      </header>
      <div className="ov-stop__columns ov-display">
        <span>Stop</span>
        <span>Time</span>
      </div>
      <div className="ov-stop__list">
        {!offer && <div className="ov-stop__note">Printing timetable…</div>}
        {offer?.spawns.map((p) => (
          <button
            key={p.id}
            type="button"
            className="ov-stop__row"
            disabled={busy}
            onClick={() => void go(p.id)}
          >
            <span className="ov-stop__label ov-display">{p.label}</span>
            <span className="ov-stop__time">{p.minutes} min</span>
          </button>
        ))}
      </div>
      {error && <div className="ov-stop__error">{error}</div>}
      <footer className="ov-stop__foot">
        <button type="button" className="ov-stop__back" disabled={busy} onClick={() => void back()}>
          <ArrowLeft size="1.75rem" />
          <span className="ov-display">Back to characters</span>
        </button>
        <span className="ov-stop__hint">Click a stop to travel</span>
      </footer>
    </div>
  );
}
