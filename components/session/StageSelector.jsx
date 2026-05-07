"use client";

export default function StageSelector({ stages, value, onChange }) {
  if (!stages?.length) return null;
  return (
    <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
      {stages.map((s) => (
        <button
          key={s.name}
          className={value === s.name ? "primary" : ""}
          onClick={() => onChange(s.name)}
          style={{ padding: "4px 12px", fontSize: 13 }}
        >
          {s.name}
        </button>
      ))}
    </div>
  );
}
