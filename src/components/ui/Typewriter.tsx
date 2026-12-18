"use client";
import { useEffect, useState } from "react";

/** Types a phrase, pauses, erases it and types the next one. */
export function Typewriter({ phrases }: { phrases: string[] }) {
  const [state, setState] = useState({ phrase: 0, length: 0, erasing: false });
  const full = phrases[state.phrase % phrases.length];
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState((s) => ({ ...s, length: full.length }));
      return;
    }
    const done = !state.erasing && state.length === full.length;
    const timer = setTimeout(() => {
      setState((s) => {
        if (done) return { ...s, erasing: true };
        if (s.erasing && s.length === 0) return { phrase: s.phrase + 1, length: 0, erasing: false };
        return { ...s, length: s.length + (s.erasing ? -1 : 1) };
      });
    }, done ? 1800 : state.erasing ? 28 : 60);
    return () => clearTimeout(timer);
  }, [state, full]);
  return <span className="typewriter" aria-label={full}>{full.slice(0, state.length)}<span className="caret" /></span>;
}
