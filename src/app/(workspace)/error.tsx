"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="card empty"><p>Something went wrong on this page.</p><button className="btn primary" onClick={reset}>Try again</button></div>;
}
