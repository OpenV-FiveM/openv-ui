/** Key prompts: a light key cap, then what it does ("ENTER  ACCEPT"). */
export function KeyHints({ keys }: { keys: { cap: string; label: string }[] }) {
  return (
    <div className="ov-keys ov-panel">
      {keys.map(({ cap, label }) => (
        <span className="ov-key" key={`${cap}-${label}`}>
          <span className="ov-key__cap">{cap}</span>
          {label}
        </span>
      ))}
    </div>
  );
}
