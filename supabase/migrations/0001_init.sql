-- Book Coaching app — initial schema.
-- Run this in the Supabase SQL editor (or via `supabase db push`).

create extension if not exists "pgcrypto";

-- ───────── coaches (mirrors auth.users) ─────────
create table public.coaches (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  voice_calibration_text text,
  voice_calibration_audio_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────── clients ─────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches(user_id) on delete cascade,
  name text not null,
  email text,
  book_topic text,
  status text not null default 'active' check (status in ('active','paused','done')),
  current_stage text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.clients(coach_id);

-- ───────── intake_forms (versioned, append-only) ─────────
create table public.intake_forms (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  answers jsonb not null,
  submitted_at timestamptz not null default now()
);
create index on public.intake_forms(client_id);

-- ───────── coaching_strategies (versioned) ─────────
create table public.coaching_strategies (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  version int not null default 1,
  stages jsonb not null,
  system_prompt text not null,
  approved_by uuid references public.coaches(user_id),
  approved_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.coaching_strategies(client_id);
create unique index coaching_strategies_active_per_client
  on public.coaching_strategies(client_id) where is_active;

-- ───────── sessions ─────────
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  coach_id uuid not null references public.coaches(user_id),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  stage_at_start text,
  summary text,
  prospect_sentiment text,
  key_insights jsonb,
  suggested_next_focus text,
  created_at timestamptz not null default now()
);
create index on public.sessions(client_id);
create index on public.sessions(coach_id);

-- ───────── session_messages ─────────
create table public.session_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  speaker text not null check (speaker in ('coach','client','unknown')),
  text text not null,
  start_ms int,
  end_ms int,
  is_final boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.session_messages(session_id);

-- ───────── suggestions_log ─────────
create table public.suggestions_log (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  triggered_at timestamptz not null default now(),
  mode text not null check (mode in ('pregen','on_demand','go_deeper')),
  context_window text,
  suggestion_text text not null,
  was_shown boolean not null default false,
  was_used boolean
);
create index on public.suggestions_log(session_id);

-- ───────── action_items ─────────
create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  description text not null,
  due_date date,
  completed_at timestamptz,
  assigned_to text not null default 'client' check (assigned_to in ('coach','client')),
  created_at timestamptz not null default now()
);
create index on public.action_items(client_id);

-- ───────── client_insights ─────────
create table public.client_insights (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  insight_text text not null,
  source text not null check (source in ('coach','client','ai')),
  tags jsonb,
  created_at timestamptz not null default now()
);
create index on public.client_insights(client_id);

-- ───────── RLS ─────────
alter table public.coaches enable row level security;
alter table public.clients enable row level security;
alter table public.intake_forms enable row level security;
alter table public.coaching_strategies enable row level security;
alter table public.sessions enable row level security;
alter table public.session_messages enable row level security;
alter table public.suggestions_log enable row level security;
alter table public.action_items enable row level security;
alter table public.client_insights enable row level security;

-- coaches: a coach row is visible to its own user.
create policy coaches_self_rw on public.coaches
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- clients: visible iff coach_id = auth.uid().
create policy clients_owner_rw on public.clients
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());

-- helper: client belongs to caller
create or replace function public.is_my_client(c_id uuid)
returns boolean language sql stable as $$
  select exists (select 1 from public.clients where id = c_id and coach_id = auth.uid());
$$;

create policy intake_forms_via_client on public.intake_forms
  for all using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));

create policy strategies_via_client on public.coaching_strategies
  for all using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));

create policy sessions_owner_rw on public.sessions
  for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());

create or replace function public.is_my_session(s_id uuid)
returns boolean language sql stable as $$
  select exists (select 1 from public.sessions where id = s_id and coach_id = auth.uid());
$$;

create policy messages_via_session on public.session_messages
  for all using (public.is_my_session(session_id)) with check (public.is_my_session(session_id));

create policy suggestions_via_session on public.suggestions_log
  for all using (public.is_my_session(session_id)) with check (public.is_my_session(session_id));

create policy actions_via_client on public.action_items
  for all using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));

create policy insights_via_client on public.client_insights
  for all using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));

-- ───────── auto-create coach row on signup ─────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.coaches (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
