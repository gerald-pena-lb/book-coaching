"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SAMPLE_RATE = 16000;
const BUFFER_SIZE = 4096;

function downsampleAndEncode(float32, fromRate, toRate = SAMPLE_RATE) {
  if (fromRate === toRate) return floatTo16BitPcm(float32);
  const ratio = fromRate / toRate;
  const newLen = Math.round(float32.length / ratio);
  const out = new Float32Array(newLen);
  let oOff = 0, iOff = 0;
  while (oOff < newLen) {
    const nextI = Math.round((oOff + 1) * ratio);
    let acc = 0, count = 0;
    for (let i = iOff; i < nextI && i < float32.length; i++) {
      acc += float32[i]; count++;
    }
    out[oOff] = count > 0 ? acc / count : 0;
    oOff++;
    iOff = nextI;
  }
  return floatTo16BitPcm(out);
}

function floatTo16BitPcm(input) {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buf;
}

function arrayBufferToBase64(ab) {
  const bytes = new Uint8Array(ab);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function encodeWav(float32, sampleRate) {
  const pcm = floatTo16BitPcm(float32);
  const buf = new ArrayBuffer(44 + pcm.byteLength);
  const view = new DataView(buf);
  function w(o, s) { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); }
  w(0, "RIFF");
  view.setUint32(4, 36 + pcm.byteLength, true);
  w(8, "WAVE"); w(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  w(36, "data");
  view.setUint32(40, pcm.byteLength, true);
  new Uint8Array(buf, 44).set(new Uint8Array(pcm));
  return new Blob([buf], { type: "audio/wav" });
}

function isLikelyHallucination(text) {
  const t = (text || "").trim();
  if (t.length < 4) return true;
  if (/^[\[\(].*[\]\)]$/.test(t)) return true; // [music], (silence)
  if (/^[^a-zA-Z]*$/.test(t)) return true;
  return false;
}

export function useAudioCapture({ onTranscript, onSpeakerObserved } = {}) {
  const [status, setStatus] = useState("idle"); // idle | requesting | streaming | error
  const [error, setError] = useState(null);
  const streamRef = useRef(null);
  const ctxRef = useRef(null);
  const procRef = useRef(null);
  const wsRef = useRef(null);
  const calibrationBufferRef = useRef(null); // Float32Array[] when capturing

  const stop = useCallback(() => {
    try { wsRef.current?.close(); } catch {}
    try { procRef.current?.disconnect(); } catch {}
    try { ctxRef.current?.close(); } catch {}
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    wsRef.current = null;
    procRef.current = null;
    ctxRef.current = null;
    streamRef.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), [stop]);

  const startStream = useCallback(async ({ source = "tab" } = {}) => {
    setError(null);
    setStatus("requesting");
    try {
      const tokenRes = await fetch("/api/stt-token", { method: "POST" });
      if (!tokenRes.ok) throw new Error("Failed to mint STT token");
      const { token } = await tokenRes.json();

      let stream;
      if (source === "tab") {
        const display = await navigator.mediaDevices.getDisplayMedia({
          audio: true, video: { width: 1, height: 1 },
        });
        const audioTracks = display.getAudioTracks();
        if (!audioTracks.length) {
          display.getTracks().forEach((t) => t.stop());
          throw new Error("No tab audio. When prompted, share a tab and tick 'Share tab audio'.");
        }
        // Drop the dummy video track.
        display.getVideoTracks().forEach((t) => t.stop());
        stream = new MediaStream(audioTracks);
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;

      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctxRef.current = ctx;
      const fromRate = ctx.sampleRate;

      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(BUFFER_SIZE, 1, 1);
      procRef.current = proc;

      const wsUrl =
        `wss://api.elevenlabs.io/v1/speech-to-text/realtime` +
        `?model_id=scribe_v2_realtime&token=${encodeURIComponent(token)}` +
        `&diarize=true&language_code=en`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => setStatus("streaming");
      ws.onerror = (e) => { setError("WebSocket error"); console.error(e); };
      ws.onclose = () => { if (status === "streaming") setStatus("idle"); };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          const txt = msg.committed_transcript || msg.transcript || msg.text;
          if (!txt) return;
          if (isLikelyHallucination(txt)) return;
          const speakerId = msg.speaker_id ?? msg.speaker ?? null;
          if (speakerId != null && onSpeakerObserved) onSpeakerObserved(speakerId, txt);
          onTranscript?.({ text: txt, speakerId, raw: msg });
        } catch (e) {
          console.warn("WS parse error", e);
        }
      };

      proc.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        if (calibrationBufferRef.current) {
          calibrationBufferRef.current.push(new Float32Array(input));
        }
        if (ws.readyState !== WebSocket.OPEN) return;
        const pcm = downsampleAndEncode(input, fromRate);
        const b64 = arrayBufferToBase64(pcm);
        ws.send(JSON.stringify({ audio: b64 }));
      };
      src.connect(proc);
      proc.connect(ctx.destination);
    } catch (e) {
      console.error(e);
      setError(e.message || "capture failed");
      setStatus("error");
      stop();
    }
  }, [onTranscript, onSpeakerObserved, status, stop]);

  const recordCalibration = useCallback(async (durationMs = 5000) => {
    // Records ~5 seconds of mic audio to a WAV blob and POSTs to /api/transcribe.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(BUFFER_SIZE, 1, 1);
    const chunks = [];
    proc.onaudioprocess = (ev) => chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
    src.connect(proc); proc.connect(ctx.destination);

    await new Promise((r) => setTimeout(r, durationMs));

    proc.disconnect();
    src.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const fromRate = ctx.sampleRate;
    await ctx.close();

    let total = 0;
    for (const c of chunks) total += c.length;
    const all = new Float32Array(total);
    let off = 0;
    for (const c of chunks) { all.set(c, off); off += c.length; }
    const wav = encodeWav(all, fromRate);

    const fd = new FormData();
    fd.append("audio", wav, "calibration.wav");
    const res = await fetch("/api/transcribe", { method: "POST", body: fd });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || "calibration failed");
    }
    const j = await res.json();
    return j.text;
  }, []);

  return { status, error, startStream, stop, recordCalibration };
}
