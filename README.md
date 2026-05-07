# Book Coaching Assistant

Real-time AI assistant for live book-coaching sessions. Stack: Next.js 15 + React 19, Anthropic Claude (`claude-opus-4-6`), ElevenLabs Scribe v2 Realtime (transcription only), Supabase (auth + Postgres + RLS).

## What it does

- Per-client file: intake form → AI-drafted, coach-approved coaching strategy with custom stages and a per-client coaching system prompt.
- Live session: shares the Google Meet tab's audio, streams it to ElevenLabs for diarized transcription, and offers Claude-generated single-question suggestions on demand. Pre-generated candidates are cached during silence so SUGGEST is instant.
- Long-term memory: every session is finalized by Claude into a summary + sentiment + action items + insights, all stored in Supabase. The next session loads those into the system prompt automatically.
- Multi-coach: each coach signs in and only sees their own clients (Postgres RLS).

## Setup

1. Copy env: `cp .env.example .env.local` and fill in the keys.
2. Install: `npm install`.
3. Create the schema: paste `supabase/migrations/0001_init.sql` into the Supabase SQL editor.
4. Run: `npm run dev` and visit http://localhost:3000.

## Env vars

- `ANTHROPIC_API_KEY` — Claude (server-side only).
- `ELEVENLABS_API_KEY` — STT only (server-side only; never exposed to the browser).
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase browser client.
- `SUPABASE_SERVICE_ROLE_KEY` — only used by trusted server-side helpers; not required for normal user flows.

## How a session goes

1. Sign in → `/dashboard` → "+ New client" → fill intake → "Save and draft strategy".
2. Claude drafts a strategy. Edit and "Approve & save".
3. Open the client → "Start live session". On first run, click "Calibrate voice" and read aloud for 5 seconds so the diarizer can label your transcript lines as `coach`.
4. Click "Start (share Meet tab)" and pick the Google Meet tab — make sure to tick "Share tab audio".
5. While the conversation runs the app pre-generates suggestions silently. Tap **SUGGEST** when you want one. Tap **Go deeper** for a more probing follow-up.
6. Click **End & finalize** — Claude writes the summary, action items, and insights into the client file. They show up at the top of the next live session as "Client memory".

## Notes

- ElevenLabs is used **only** for speech-to-text. All reasoning (suggestions, strategy generation, finalize) is Claude `claude-opus-4-6`.
- Audio never hits Vercel — the browser streams directly to ElevenLabs over a single-use token minted server-side.
- Prompt caching (`cache_control: ephemeral`) is used on every Claude call so repeated `/api/coach` requests within ~5 minutes reuse the system-prompt prefix.
