"use client";

export default function Suggestions({ suggestion, loading, onSuggest, onGoDeeper, onClear }) {
  return (
    <div className="col">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="h2">Coaching suggestion</div>
        <div className="row">
          <button className="primary" disabled={loading} onClick={onSuggest}>
            {loading ? "Thinking…" : "SUGGEST"}
          </button>
          {suggestion && (
            <>
              <button onClick={onGoDeeper} disabled={loading}>Go deeper</button>
              <button onClick={onClear}>Clear</button>
            </>
          )}
        </div>
      </div>
      {suggestion ? (
        <div className="suggestion-card">
          <div>{suggestion.text}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
            source: {suggestion.source}
          </div>
        </div>
      ) : (
        <div className="muted" style={{ fontSize: 13 }}>
          Tap SUGGEST when you need a question to ask.
        </div>
      )}
    </div>
  );
}
