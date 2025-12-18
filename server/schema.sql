
-- Tabellen
create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  owner_email text,
  created_at timestamptz default now()
);

create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references quizzes(id) on delete cascade,
  text text not null,
  time_limit int default 20000,
  created_at timestamptz default now()
);

create table if not exists options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  text text not null,
  is_correct boolean default false,
  created_at timestamptz default now()
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references quizzes(id),
  pin text unique not null,
  status text default 'lobby',
  created_at timestamptz default now(),
  ended_at timestamptz
);

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  nickname text not null,
  score int default 0,
  joined_at timestamptz default now()
);

create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  option_ids jsonb default '[]'::jsonb,
  is_correct boolean,
  time_ms int,
  points int default 0,
  created_at timestamptz default now()
);

-- Indizes
create index if not exists idx_questions_quiz on questions(quiz_id);
create index if not exists idx_options_question on options(question_id);
create index if not exists idx_players_session on players(session_id);
create index if not exists idx_answers_session on answers(session_id);
create index if not exists idx_answers_question on answers(question_id);
create index if not exists idx_sessions_pin on sessions(pin);
