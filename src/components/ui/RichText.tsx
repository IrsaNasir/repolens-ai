import { Fragment } from "react";

/** Safe formatting for headings, bullets, **bold** and `code` (no raw HTML). */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : <Fragment key={i}>{part}</Fragment>
  );
}
export function RichText({ text }: { text: string }) {
  return (
    <div className="rich">
      {text.split("\n").map((line, i) => {
        if (!line.trim()) return <br key={i} />;
        const heading = line.match(/^#{1,4}\s+(.*)/);
        if (heading) return <h4 key={i}>{inline(heading[1])}</h4>;
        const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
        if (bullet) return <div key={i} className="bullet">{inline(bullet[1])}</div>;
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}
