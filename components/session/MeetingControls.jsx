"use client";

export default function MeetingControls({ status, onStart, onStop, onCalibrate, calibrationText, calibrating }) {
  const isLive = status === "streaming";
  return (
    <div className="card row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
      <div className="row">
        <span className={`dot ${isLive ? "live" : ""}`} />
        <b>{isLive ? "Listening" : status === "requesting" ? "Connecting…" : "Idle"}</b>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button onClick={onCalibrate} disabled={calibrating || isLive} title="Record 5 seconds of your voice so the app can label your transcript lines as 'coach'.">
          {calibrating ? "Recording 5s…" : calibrationText ? "Re-calibrate voice" : "Calibrate voice (5s)"}
        </button>
        {!isLive ? (
          <button className="primary" onClick={onStart}>Start (share Meet tab)</button>
        ) : (
          <button className="danger" onClick={onStop}>Stop</button>
        )}
      </div>
    </div>
  );
}
