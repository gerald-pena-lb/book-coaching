"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PREGEN_DEBOUNCE_MS = 700;

export function useCoachingSession({ clientId, sessionId, currentStage }) {
  const [transcript, setTranscript] = useState([]); // [{speaker, text, ts}]
  const [suggestion, setSuggestion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cacheRef = useRef([]); // pregenerated candidates
  const debounceRef = useRef(null);
  const conversationRef = useRef([]); // mirror of transcript for closures

  const speakerMapRef = useRef(new Map()); // speaker_id -> 'coach' | 'client'
  const calibrationRef = useRef("");

  const setCalibration = useCallback((text) => { calibrationRef.current = text || ""; }, []);

  const observeSpeaker = useCallback((speakerId, text) => {
    if (!speakerId || !calibrationRef.current) return;
    if (speakerMapRef.current.has(speakerId)) return;
    // First-pass mapping: if any chunk attributed to this speaker_id roughly
    // matches the calibration text, mark them as coach. Otherwise client.
    const t = (text || "").toLowerCase();
    const cal = calibrationRef.current.toLowerCase();
    const overlap = cal.split(/\s+/).filter((w) => w.length > 4 && t.includes(w)).length;
    if (overlap >= 2) speakerMapRef.current.set(speakerId, "coach");
  }, []);

  const labelOf = useCallback((speakerId) => {
    if (speakerId == null) return "unknown";
    if (speakerMapRef.current.has(speakerId)) return speakerMapRef.current.get(speakerId);
    // First-seen-after-coach default: anyone we haven't mapped is client.
    speakerMapRef.current.set(speakerId, "client");
    return "client";
  }, []);

  const addTranscript = useCallback(({ text, speakerId }) => {
    const speaker = labelOf(speakerId);
    const entry = { speaker, text, ts: Date.now() };
    setTranscript((prev) => {
      const next = [...prev, entry];
      conversationRef.current = next;
      return next;
    });

    if (sessionId) {
      // Persist (best-effort). We batch via a queue to avoid hammering the DB.
      void fetch(`/api/sessions/${sessionId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaker, text }),
      }).catch(() => {});
    }

    // Schedule pre-generation.
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void pregenerate();
    }, PREGEN_DEBOUNCE_MS);
  }, [labelOf, sessionId]);

  const buildBody = useCallback((extra = {}) => ({
    clientId,
    sessionId,
    currentStage,
    conversationHistory: conversationRef.current.slice(-30),
    latestText: conversationRef.current.slice(-1)[0]?.text || "",
    ...extra,
  }), [clientId, sessionId, currentStage]);

  const pregenerate = useCallback(async () => {
    if (!clientId) return;
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody({ pregenerate: true })),
      });
      if (!res.ok) return;
      const j = await res.json();
      cacheRef.current = j.suggestions || [];
    } catch {}
  }, [clientId, buildBody]);

  const requestSuggestion = useCallback(async () => {
    setError(null);
    if (cacheRef.current.length > 0) {
      const cached = cacheRef.current[0];
      cacheRef.current = cacheRef.current.slice(1);
      setSuggestion({ text: cached.text, source: "pregen" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody({ pregenerate: false })),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `Coach failed (${res.status})`);
      }
      const j = await res.json();
      const s = j.suggestions?.[0];
      setSuggestion(s ? { text: s.text, source: "on_demand" } : null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [buildBody]);

  const goDeeper = useCallback(async () => {
    if (!suggestion) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildBody({ goDeeper: true, previousSuggestion: suggestion.text })),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Go deeper failed");
      }
      const j = await res.json();
      const s = j.suggestions?.[0];
      if (s) setSuggestion({ text: s.text, source: "go_deeper" });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [suggestion, buildBody]);

  const clearSuggestion = useCallback(() => setSuggestion(null), []);

  useEffect(() => () => debounceRef.current && clearTimeout(debounceRef.current), []);

  return {
    transcript,
    addTranscript,
    suggestion,
    requestSuggestion,
    goDeeper,
    clearSuggestion,
    loading,
    error,
    setCalibration,
    observeSpeaker,
  };
}
