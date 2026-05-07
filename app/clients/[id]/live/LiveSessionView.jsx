"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAudioCapture } from "@/hooks/useAudioCapture";
import { useCoachingSession } from "@/hooks/useCoachingSession";
import MeetingControls from "@/components/session/MeetingControls";
import StageSelector from "@/components/session/StageSelector";
import Suggestions from "@/components/session/Suggestions";
import Transcript from "@/components/session/Transcript";
import ClientMemoryPanel from "@/components/session/ClientMemoryPanel";

export default function LiveSessionView({ client, strategy, sessionId, initialStage, calibrationText, memory }) {
  const router = useRouter();
  const [stage, setStage] = useState(initialStage);
  const [calibrationLocal, setCalibrationLocal] = useState(calibrationText);
  const [calibrating, setCalibrating] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState(null);

  const session = useCoachingSession({ clientId: client.id, sessionId, currentStage: stage });

  const audio = useAudioCapture({
    onTranscript: ({ text, speakerId }) => session.addTranscript({ text, speakerId }),
    onSpeakerObserved: session.observeSpeaker,
  });

  useEffect(() => {
    session.setCalibration(calibrationLocal);
  }, [calibrationLocal, session]);

  const onCalibrate = useCallback(async () => {
    setCalibrating(true);
    try {
      const text = await audio.recordCalibration(5000);
      setCalibrationLocal(text);
    } catch (e) {
      alert(e.message);
    } finally {
      setCalibrating(false);
    }
  }, [audio]);

  const onStart = useCallback(() => audio.startStream({ source: "tab" }), [audio]);
  const onStop = useCallback(() => audio.stop(), [audio]);

  async function endSession() {
    setEnding(true);
    setEndError(null);
    try {
      audio.stop();
      const res = await fetch(`/api/sessions/${sessionId}/finalize`, { method: "POST" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Finalize failed");
      }
      router.push(`/clients/${client.id}/sessions/${sessionId}`);
      router.refresh();
    } catch (e) {
      setEndError(e.message);
    } finally {
      setEnding(false);
    }
  }

  return (
    <div className="app-shell col" style={{ gap: 14 }}>
      <header className="row" style={{ justifyContent: "space-between" }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="h1">{client.name} — live session</h1>
          <span className="muted">{client.book_topic}</span>
        </div>
        <div className="row">
          <button className="danger" onClick={endSession} disabled={ending}>
            {ending ? "Finalizing…" : "End & finalize"}
          </button>
        </div>
      </header>

      <ClientMemoryPanel
        summaries={memory.summaries}
        openActions={memory.openActions}
        insights={memory.insights}
      />

      <MeetingControls
        status={audio.status}
        onStart={onStart}
        onStop={onStop}
        onCalibrate={onCalibrate}
        calibrationText={calibrationLocal}
        calibrating={calibrating}
      />
      {audio.error && <div style={{ color: "var(--danger)" }}>{audio.error}</div>}
      {!calibrationLocal && (
        <div className="card" style={{ background: "var(--surface-2)" }}>
          <b>Calibrate first.</b> Tap "Calibrate voice" and speak for 5 seconds. The app uses
          this to label which transcript lines come from you vs. the client.
        </div>
      )}

      <div className="card col">
        <div className="muted">Current stage</div>
        <StageSelector stages={strategy.stages} value={stage} onChange={setStage} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="card">
          <Suggestions
            suggestion={session.suggestion}
            loading={session.loading}
            onSuggest={session.requestSuggestion}
            onGoDeeper={session.goDeeper}
            onClear={session.clearSuggestion}
          />
        </div>
        <div className="col" style={{ gap: 8 }}>
          <div className="h2">Transcript</div>
          <Transcript entries={session.transcript} />
        </div>
      </div>

      {session.error && <div style={{ color: "var(--danger)" }}>{session.error}</div>}
      {endError && <div style={{ color: "var(--danger)" }}>{endError}</div>}
    </div>
  );
}
