import type { ConfirmOptions } from '@openv/contracts';
import { useEffect, useRef } from 'react';
import { Button } from '../kit/Button.tsx';
import { KeyHints } from '../kit/KeyHints.tsx';
import './confirm.css';

/** Sandbox's confirm: a title, a description and two answers. Escape (handled by the client) declines. */
export function Confirm({
  options,
  answer,
}: {
  options: ConfirmOptions;
  answer: (accepted: boolean) => void;
}) {
  const accept = useRef<HTMLButtonElement>(null);
  useEffect(() => accept.current?.focus(), []);
  return (
    <div className="ov-scrim ov-interactive">
      <div className="ov-confirm ov-panel" role="dialog" aria-modal="true" aria-labelledby="ov-confirm-title">
        <div id="ov-confirm-title" className="ov-confirm__title ov-display">
          {options.title}
        </div>
        {options.description && <p className="ov-confirm__description">{options.description}</p>}
        <div className="ov-confirm__actions">
          <Button variant="primary" ref={accept} onClick={() => answer(true)}>
            {options.accept ?? 'Yes'}
          </Button>
          <Button onClick={() => answer(false)}>{options.deny ?? 'No'}</Button>
        </div>
        <div className="ov-confirm__keys">
          <KeyHints
            keys={[
              { cap: 'Enter', label: 'Choose' },
              { cap: 'Esc', label: 'Close' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
