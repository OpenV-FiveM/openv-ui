import type { CharacterSummary, SpawnPoint } from '@openv/contracts';
import { Clock, Plus, User } from 'lucide-react';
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

/** Sandbox's character screen over the character service: choose, create, delete, then spawn. */
export function Characters() {
  const [characters, setCharacters] = useState<CharacterSummary[] | null>(null);
  const [max, setMax] = useState(0);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [spawns, setSpawns] = useState<SpawnPoint[]>([]);
  const [spawn, setSpawn] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<CharacterSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [afk, setAfk] = useState<number | null>(null);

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
    setSelected((s) => s ?? result.value.characters[0]?.id ?? 'new');
  }, []);

  useEffect(() => {
    void load();
    return onPush('characters:afk', ({ seconds }) => setAfk(seconds));
  }, [load]);

  useEffect(() => {
    if (afk === null || afk <= 0) return;
    const timer = setTimeout(() => setAfk(afk - 1), 1000);
    return () => clearTimeout(timer);
  }, [afk]);

  // Choosing a card asks the server where that character may spawn.
  useEffect(() => {
    setSpawns([]);
    setSpawn(null);
    if (typeof selected !== 'number') return;
    let live = true;
    const fetchSpawns = async (id: number) => {
      const result = await ask('characters:select', { id });
      if (!live) return;
      if (!result.ok) return setError(failureMessage(result.reason));
      setError(null);
      setSpawns(result.value);
      setSpawn(result.value[0]?.id ?? null);
    };
    void fetchSpawns(selected);
    return () => {
      live = false;
    };
  }, [selected]);

  const slots: Slot[] = [
    ...(characters ?? []).map((c) => c.id),
    ...((characters?.length ?? 0) < max ? ['new' as const] : []),
  ];
  const current = characters?.find((c) => c.id === selected) ?? null;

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
    if (creating) return;
    const onKey = (event: KeyboardEvent) => {
      if (deleting) {
        if (event.key === 'Escape') setDeleting(null);
        return;
      }
      if (event.target instanceof HTMLInputElement) return;
      const index = selected === null ? -1 : slots.indexOf(selected);
      if (event.key === 'ArrowRight' && slots.length) setSelected(slots[(index + 1) % slots.length]!);
      else if (event.key === 'ArrowLeft' && slots.length)
        setSelected(slots[(index - 1 + slots.length) % slots.length]!);
      else if (event.key === 'Enter') {
        if (selected === 'new') setCreating(true);
        else void play();
      } else if (event.key === 'Delete' && current) setDeleting(current);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="ov-chars ov-interactive">
      <div>
        <div className="ov-chars__title ov-display">{creating ? 'Create character' : 'Choose character'}</div>
        {max > 0 && (
          <div className="ov-chars__subtitle">
            Up to {max} character{max === 1 ? '' : 's'} per account
          </div>
        )}
      </div>

      {creating ? (
        <CreateCharacter
          cancel={() => setCreating(false)}
          done={(c) => {
            setCreating(false);
            setCharacters((list) => [...(list ?? []), c]);
            setSelected(c.id);
          }}
        />
      ) : (
        <div className="ov-chars__body">
          <div className="ov-chars__cards">
            {characters === null && <div className="ov-chars__note">{error ?? 'Loading characters…'}</div>}
            {characters?.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`ov-card${selected === c.id ? ' ov-card--selected' : ''}`}
                onClick={() => setSelected(c.id)}
                onDoubleClick={() => void play()}
              >
                {selected === c.id && <span className="ov-card__badge ov-display">Selected</span>}
                <User className="ov-card__silhouette" size="10rem" strokeWidth={1} />
                <span className="ov-card__state ov-display">State ID {c.stateId}</span>
                <span className="ov-card__name ov-display">
                  {c.firstName}
                  <br />
                  {c.lastName}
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
                onClick={() => (selected === 'new' ? setCreating(true) : setSelected('new'))}
                onDoubleClick={() => setCreating(true)}
              >
                <Plus size="3rem" strokeWidth={1.25} />
                <span className="ov-card__name ov-display">New character</span>
                <span className="ov-card__meta">
                  {max - characters.length} of {max} slot{max === 1 ? '' : 's'} free
                </span>
              </button>
            )}
          </div>

          <div className="ov-chars__side">
            <div className="ov-chars__side-label ov-display">Spawn at</div>
            <div className="ov-chars__spawns">
              {current ? (
                spawns.map((p) => (
                  <Button
                    key={p.id}
                    variant={spawn === p.id ? 'selected' : 'default'}
                    onClick={() => setSpawn(p.id)}
                    onDoubleClick={() => void play()}
                  >
                    {p.label}
                  </Button>
                ))
              ) : (
                <div className="ov-chars__note">
                  {selected === 'new'
                    ? 'Create a character to choose where they start.'
                    : 'Choose a character.'}
                </div>
              )}
            </div>
            {error && characters !== null && <div className="ov-chars__error">{error}</div>}
            {selected === 'new' ? (
              <Button variant="primary" className="ov-chars__play" onClick={() => setCreating(true)}>
                Create character
              </Button>
            ) : (
              <Button
                variant="primary"
                className="ov-chars__play"
                disabled={!current || !spawn || busy}
                onClick={() => void play()}
              >
                {current ? `Play as ${current.firstName}` : 'Play'}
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
        <div>
          {afk !== null && (
            <div className="ov-afk">
              <Clock size="1.125rem" />
              <span>
                You will be removed for being idle in <strong>{clock(afk)}</strong>
              </span>
            </div>
          )}
        </div>
        {!creating && (
          <KeyHints
            keys={[
              { cap: '←→', label: 'Move' },
              { cap: 'Enter', label: selected === 'new' ? 'Create' : 'Play' },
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
