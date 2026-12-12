import type { CharacterSummary, SpawnPoint } from '@openv/contracts';
import { Clock, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { clock, failureMessage, formatDob, lastPlayed } from '../../../src/domain/characters.ts';
import { Confirm } from '../confirm/Confirm.tsx';
import { Button } from '../kit/Button.tsx';
import { KeyHints } from '../kit/KeyHints.tsx';
import { onPush } from '../nui.ts';
import { ask } from './ask.ts';
import './characters.css';
import { CreateCharacter } from './CreateCharacter.tsx';

type Slot = number | 'new';

/**
 * Sandbox's character select over the character service, in two steps: choose a character (cards along the bottom,
 * the 3D scene behind), then choose where to spawn while the character waits at the bus stop.
 */
export function Characters() {
  const [characters, setCharacters] = useState<CharacterSummary[] | null>(null);
  const [max, setMax] = useState(0);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [step, setStep] = useState<'choose' | 'spawn'>('choose');
  const [spawns, setSpawns] = useState<SpawnPoint[]>([]);
  const [spawn, setSpawn] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<CharacterSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [afk, setAfk] = useState<number | null>(null);
  const [intro, setIntro] = useState(false);
  const [screen, setScreen] = useState(false);
  // The Spawn At panel only if no spawn screen appears in the world (no scene, or no bus stop nearby).
  const [panel, setPanel] = useState(false);

  const load = useCallback(async () => {
    const result = await ask('characters:list', {});
    if (!result.ok) {
      setError(failureMessage(result.reason));
      // Joining: the session may not exist yet.
      if (result.reason === 'no_session' || result.reason === 'timeout') setTimeout(() => void load(), 2000);
      return;
    }
    setError(null);
    setCharacters(result.value.characters);
    setMax(result.value.max);
    // Nothing is picked at first, so moving to a card turns the scene's camera to it.
    setSelected((s) => s ?? (result.value.characters.length === 0 ? 'new' : null));
  }, []);

  useEffect(() => {
    void load();
    const offs = [
      onPush('characters:afk', ({ seconds }) => setAfk(seconds)),
      onPush('characters:intro', ({ active }) => setIntro(active)),
      onPush('characters:screen', ({ open }) => setScreen(open)),
      // Back from the spawn screen in the world: choose again.
      onPush('characters:reset', () => {
        void ask('characters:focus', { id: null });
        setStep('choose');
        setSelected(null);
        setError(null);
        setBusy(false);
        setScreen(false);
        void load();
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [load]);

  useEffect(() => {
    setPanel(false);
    if (step !== 'spawn' || screen) return;
    const timer = setTimeout(() => setPanel(true), 6000);
    return () => clearTimeout(timer);
  }, [step, screen]);

  // The opening view: any key or click moves on.
  useEffect(() => {
    if (!intro) return;
    const skip = () => {
      setIntro(false);
      void ask('characters:skipIntro', {});
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('mousedown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('mousedown', skip);
    };
  }, [intro]);

  useEffect(() => {
    if (afk === null || afk <= 0) return;
    const timer = setTimeout(() => setAfk(afk - 1), 1000);
    return () => clearTimeout(timer);
  }, [afk]);

  const slots: Slot[] = [
    ...(characters ?? []).map((c) => c.id),
    ...((characters?.length ?? 0) < max ? ['new' as const] : []),
  ];
  const current = characters?.find((c) => c.id === selected) ?? null;

  /** A card the player picked: the scene turns to that character. */
  const pick = (slot: Slot) => {
    setSelected(slot);
    void ask('characters:focus', { id: typeof slot === 'number' ? slot : null });
  };

  const proceed = async () => {
    if (!current || busy) return;
    setBusy(true);
    const result = await ask('characters:select', { id: current.id });
    setBusy(false);
    if (!result.ok) return setError(failureMessage(result.reason));
    setError(null);
    setSpawns(result.value);
    setSpawn(result.value[0]?.id ?? null);
    setStep('spawn');
  };

  const back = async () => {
    if (busy) return;
    setBusy(true);
    void ask('characters:focus', { id: null });
    const result = await ask('characters:deselect', {});
    setBusy(false);
    if (!result.ok) return setError(failureMessage(result.reason));
    setError(null);
    setStep('choose');
  };

  const play = async () => {
    if (!current || !spawn || busy) return;
    setBusy(true);
    const result = await ask('characters:spawn', { spawnPointId: spawn });
    setBusy(false);
    if (!result.ok) setError(failureMessage(result.reason));
  };

  const remove = async (character: CharacterSummary) => {
    setDeleting(null);
    const result = await ask('characters:delete', { id: character.id });
    if (!result.ok) return setError(failureMessage(result.reason));
    setSelected(null);
    setCharacters(null);
    await load();
  };

  useEffect(() => {
    if (creating || intro || screen || (step === 'spawn' && !panel)) return;
    const onKey = (event: KeyboardEvent) => {
      if (deleting) {
        if (event.key === 'Escape') setDeleting(null);
        return;
      }
      if (event.target instanceof HTMLInputElement) return;
      if (step === 'spawn') {
        const index = spawns.findIndex((p) => p.id === spawn);
        if (event.key === 'ArrowDown' && spawns.length) setSpawn(spawns[(index + 1) % spawns.length]!.id);
        else if (event.key === 'ArrowUp' && spawns.length)
          setSpawn(spawns[(index - 1 + spawns.length) % spawns.length]!.id);
        else if (event.key === 'Enter') void play();
        else if (event.key === 'Escape' || event.key === 'Backspace') void back();
        else return;
      } else {
        const index = selected === null ? -1 : slots.indexOf(selected);
        if (event.key === 'ArrowRight' && slots.length) pick(slots[(index + 1) % slots.length]!);
        else if (event.key === 'ArrowLeft' && slots.length)
          pick(slots[(index - 1 + slots.length) % slots.length]!);
        else if (event.key === 'Enter') {
          if (selected === 'new') setCreating(true);
          else void proceed();
        } else if (event.key === 'Delete' && current) setDeleting(current);
        else return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const afkNotice = afk !== null && (
    <div className="ov-afk">
      <Clock size="1.125rem" />
      <span>
        You will be removed for being idle in <strong>{clock(afk)}</strong>
      </span>
    </div>
  );

  if (intro)
    return (
      <div className="ov-chars ov-chars--intro ov-interactive">
        <div className="ov-chars__continue ov-display">Press any key to continue</div>
        <div className="ov-chars__footer">
          <div>{afkNotice}</div>
          <KeyHints keys={[{ cap: 'Any key', label: 'Continue' }]} />
        </div>
      </div>
    );

  if (step === 'spawn' && current && (screen || !panel))
    return (
      <div className="ov-chars ov-chars--spawn">
        <div className="ov-chars__head">
          <div className="ov-chars__title ov-display">
            {current.firstName} {current.lastName}
          </div>
          <div className="ov-chars__subtitle">
            {screen ? 'Pick a stop on the screen at the bus stop' : 'Heading to the bus stop…'}
          </div>
        </div>
        <div className="ov-chars__footer">
          <div>{afkNotice}</div>
          <KeyHints
            keys={[
              { cap: 'Mouse', label: 'Point' },
              { cap: 'Click', label: 'Travel' },
            ]}
          />
        </div>
      </div>
    );

  if (step === 'spawn' && current)
    return (
      <div className="ov-chars ov-chars--spawn ov-interactive">
        <div className="ov-chars__head">
          <div className="ov-chars__title ov-display">
            {current.firstName} {current.lastName}
          </div>
          <div className="ov-chars__subtitle">State ID {current.stateId}</div>
        </div>
        <div className="ov-chars__side">
          <div className="ov-chars__side-label ov-display">Spawn at</div>
          <div className="ov-chars__spawns">
            {spawns.map((p) => (
              <Button
                key={p.id}
                variant={spawn === p.id ? 'selected' : 'default'}
                onClick={() => setSpawn(p.id)}
                onDoubleClick={() => void play()}
              >
                {p.label}
              </Button>
            ))}
          </div>
          {error && <div className="ov-chars__error">{error}</div>}
          <Button
            variant="primary"
            className="ov-chars__play"
            disabled={!spawn || busy}
            onClick={() => void play()}
          >
            Play as {current.firstName}
          </Button>
          <Button disabled={busy} onClick={() => void back()}>
            Back
          </Button>
        </div>
        <div className="ov-chars__footer">
          <div>{afkNotice}</div>
          <KeyHints
            keys={[
              { cap: '↑↓', label: 'Move' },
              { cap: 'Enter', label: 'Play' },
              { cap: 'Esc', label: 'Back' },
            ]}
          />
        </div>
      </div>
    );

  return (
    <div className="ov-chars ov-interactive">
      <div className="ov-chars__head">
        <div className="ov-chars__title ov-display">{creating ? 'Create character' : 'Choose character'}</div>
        {max > 0 && (
          <div className="ov-chars__subtitle">
            Up to {max} character{max === 1 ? '' : 's'} per account
          </div>
        )}
      </div>

      {creating ? (
        <div className="ov-chars__create">
          <CreateCharacter
            cancel={() => setCreating(false)}
            done={(c) => {
              setCreating(false);
              setCharacters((list) => [...(list ?? []), c]);
              setSelected(c.id);
            }}
          />
        </div>
      ) : (
        <div className="ov-chars__row">
          <div className="ov-chars__cards">
            {characters === null && <div className="ov-chars__note">{error ?? 'Loading characters…'}</div>}
            {characters?.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`ov-card${selected === c.id ? ' ov-card--selected' : ''}`}
                onClick={() => pick(c.id)}
                onDoubleClick={() => void proceed()}
              >
                {selected === c.id && <span className="ov-card__badge ov-display">Selected</span>}
                <span className="ov-card__state ov-display">State ID {c.stateId}</span>
                <span className="ov-card__name ov-display">
                  {c.firstName} {c.lastName}
                </span>
                <span className="ov-card__meta">
                  <span>{formatDob(c.dob)}</span>
                  <span>{c.gender === 'male' ? 'Male' : 'Female'}</span>
                  <br />
                  {lastPlayed(c.lastPlayedAt, Date.now())}
                </span>
              </button>
            ))}
            {characters !== null && characters.length < max && (
              <button
                type="button"
                className={`ov-card ov-card--new${selected === 'new' ? ' ov-card--selected' : ''}`}
                onClick={() => (selected === 'new' ? setCreating(true) : pick('new'))}
                onDoubleClick={() => setCreating(true)}
              >
                <Plus size="2rem" strokeWidth={1.25} />
                <span className="ov-card__name ov-display">New character</span>
                <span className="ov-card__meta">
                  {max - characters.length} of {max} slot{max === 1 ? '' : 's'} free
                </span>
              </button>
            )}
          </div>

          <div className="ov-chars__actions">
            {error && characters !== null && <div className="ov-chars__error">{error}</div>}
            {selected === 'new' ? (
              <Button variant="primary" className="ov-chars__play" onClick={() => setCreating(true)}>
                Create character
              </Button>
            ) : (
              <Button
                variant="primary"
                className="ov-chars__play"
                disabled={!current || busy}
                onClick={() => void proceed()}
              >
                {current ? `Continue as ${current.firstName}` : 'Continue'}
              </Button>
            )}
            {current && (
              <Button variant="danger" onClick={() => setDeleting(current)}>
                Delete character
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="ov-chars__footer">
        <div>{afkNotice}</div>
        {!creating && (
          <KeyHints
            keys={[
              { cap: '←→', label: 'Move' },
              { cap: 'Enter', label: selected === 'new' ? 'Create' : 'Continue' },
              ...(current ? [{ cap: 'Del', label: 'Delete' }] : []),
            ]}
          />
        )}
      </div>

      {deleting && (
        <Confirm
          options={{
            title: `Delete ${deleting.firstName} ${deleting.lastName}?`,
            description: 'This cannot be undone. Their state id is never given to anyone else.',
            accept: 'Delete',
            deny: 'Keep',
          }}
          answer={(yes) => (yes ? void remove(deleting) : setDeleting(null))}
        />
      )}
    </div>
  );
}
