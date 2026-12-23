-- ============================================================
-- 0058: Lupe, the automatic helper behind the Help button.
--
--   * help_answers               every question an owner asked Lupe and what Lupe
--                                said, so a follow-up question makes sense, and so
--                                Michael can read the answers in HQ -> Lupe.
--   * problem_reports.helper_talk  what Lupe and the owner said before the request
--                                went to a person.
--
-- Written and read only by the server.
-- ============================================================

create table if not exists public.help_answers (
  id uuid primary key default gen_random_uuid(),
  -- One open Help sheet = one talk, with its follow-up questions.
  talk_id uuid not null,
  business_id uuid references public.businesses (id) on delete cascade,
  asked_by uuid references auth.users (id) on delete cascade,
  is_demo boolean not null default false,
  question text not null check (length(question) <= 2000),
  answer text not null default '' check (length(answer) <= 2000),
  -- Both in English for HQ, filled in just after. Empty when they already were, or if it failed.
  question_en text not null default '' check (length(question_en) <= 4000),
  answer_en text not null default '' check (length(answer_en) <= 4000),
  -- Why it needs a person (lib/help-rules.ts). Empty when Lupe answered.
  reason text not null default '' check (length(reason) <= 30),
  -- answered: they read it and said nothing. solved: they tapped "That solved it". person: passed to Cuadrix.
  status text not null default 'answered' check (status in ('answered', 'solved', 'person')),
  page_path text not null default '' check (length(page_path) <= 500),
  app_lang text not null default '' check (length(app_lang) <= 5),
  -- What the answer cost, in millionths of a dollar (without the voice).
  cost_micros integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists help_answers_talk_idx on public.help_answers (talk_id, created_at);
create index if not exists help_answers_person_idx on public.help_answers (asked_by, created_at desc);
create index if not exists help_answers_recent_idx on public.help_answers (created_at desc);

alter table public.help_answers enable row level security;
revoke all on public.help_answers from anon, authenticated;
grant all on public.help_answers to service_role;

alter table public.problem_reports
  add column if not exists helper_talk text not null default '' check (length(helper_talk) <= 20000);
