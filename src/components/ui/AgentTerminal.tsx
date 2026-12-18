export function AgentTerminal({ lines, busy }: { lines: string[]; busy: boolean }) {
  return (
    <div className="terminal" role="log" aria-live="polite">
      <div className="terminal-bar"><i /><i /><i /><span>repolens-agent</span></div>
      <div className="terminal-body">
        {lines.map((l, i) => <div key={i}><span className="prompt">$</span> {l}</div>)}
        {busy && <span className="caret" />}
      </div>
    </div>
  );
}
