"use client";

import { useEffect, useRef } from "react";

export default function Transcript({ entries }) {
  const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [entries]);

  return (
    <div className="card" style={{ height: 360, overflowY: "auto" }}>
      {(!entries || entries.length === 0) && <div className="muted">Waiting for audio…</div>}
      {entries?.map((e, i) => (
        <div key={i} className={`transcript-line ${e.speaker}`}>
          <span className="speaker">{e.speaker}:</span>
          <span>{e.text}</span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
