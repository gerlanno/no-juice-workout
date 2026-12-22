-- App de treino — schema v1 (2026-12-22)
-- Rodar no SQL Editor do Supabase (projeto cyrvkuwfjuhbcqttccry).
-- Prefixo fit_ para conviver com as tabelas fin_* do gerenciador financeiro.
-- Idempotente: pode rodar de novo sem duplicar.

create extension if not exists pgcrypto;

-- Catálogo de exercícios.
-- owner_id nulo  = catálogo geral (gifs/vídeos do repositório do GitHub)
-- owner_id cheio = exercício criado pelo próprio usuário
create table if not exists public.fit_exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null,
  slug text,
  muscle_primary text not null,          -- peito, costas, pernas, ombros, biceps, triceps, gluteos, panturrilha, abdomen, antebraco, cardio
  muscle_secondary text[] not null default '{}',
  equipment text,                         -- barra, halter, maquina, cabo, peso_corporal, kettlebell, elastico
  category text not null default 'forca', -- forca, cardio, mobilidade
  gif_url text,
  video_url text,
  image_url text,
  instructions text,
  source_path text,                       -- caminho do arquivo no repositório do GitHub
  created_at timestamptz not null default now()
);
create unique index if not exists fit_exercises_catalog_slug_idx
  on public.fit_exercises (slug) where owner_id is null and slug is not null;
create index if not exists fit_exercises_muscle_idx
  on public.fit_exercises (muscle_primary);
create index if not exists fit_exercises_owner_idx
  on public.fit_exercises (owner_id);

-- Rotinas montadas pelo usuário (Treino A, B, C / Push, Pull, Legs...)
create table if not exists public.fit_routines (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  position int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fit_routines_owner_idx
  on public.fit_routines (owner_id, position);

-- Exercícios dentro de uma rotina, com alvo de séries/reps e descanso
create table if not exists public.fit_routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.fit_routines (id) on delete cascade,
  exercise_id uuid not null references public.fit_exercises (id) on delete restrict,
  position int not null default 0,
  target_sets int not null default 3,
  target_reps_min int,
  target_reps_max int,
  rest_seconds int not null default 90,
  superset_group text,                    -- mesmo valor = supersérie
  notes text,
  unique (routine_id, position)
);
create index if not exists fit_routine_exercises_routine_idx
  on public.fit_routine_exercises (routine_id, position);

-- Sessão de treino executada
create table if not exists public.fit_workouts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  routine_id uuid references public.fit_routines (id) on delete set null,
  name text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists fit_workouts_owner_idx
  on public.fit_workouts (owner_id, started_at desc);

-- Cada série feita dentro de uma sessão
create table if not exists public.fit_workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.fit_workouts (id) on delete cascade,
  exercise_id uuid not null references public.fit_exercises (id) on delete restrict,
  position int not null default 0,        -- ordem do exercício na sessão
  set_number int not null default 1,
  set_type text not null default 'normal'
    check (set_type in ('warmup', 'normal', 'drop', 'failure')),
  weight_kg numeric(7,2),
  reps int,
  rpe numeric(3,1) check (rpe is null or (rpe >= 1 and rpe <= 10)),
  duration_seconds int,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists fit_workout_sets_workout_idx
  on public.fit_workout_sets (workout_id, position, set_number);
create index if not exists fit_workout_sets_exercise_idx
  on public.fit_workout_sets (exercise_id, created_at desc);

-- Peso e medidas corporais
create table if not exists public.fit_body_measurements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  measured_at date not null default current_date,
  weight_kg numeric(6,2),
  body_fat_pct numeric(5,2),
  chest_cm numeric(6,2),
  waist_cm numeric(6,2),
  hip_cm numeric(6,2),
  arm_cm numeric(6,2),
  thigh_cm numeric(6,2),
  calf_cm numeric(6,2),
  notes text,
  created_at timestamptz not null default now(),
  unique (owner_id, measured_at)
);

-- RLS: cada usuário só enxerga e mexe no que é dele.
-- Catálogo geral (owner_id nulo) é leitura para qualquer logado;
-- escrita no catálogo só pela chave secret (importação dos gifs).
alter table public.fit_exercises enable row level security;
alter table public.fit_routines enable row level security;
alter table public.fit_routine_exercises enable row level security;
alter table public.fit_workouts enable row level security;
alter table public.fit_workout_sets enable row level security;
alter table public.fit_body_measurements enable row level security;

drop policy if exists fit_exercises_select on public.fit_exercises;
create policy fit_exercises_select on public.fit_exercises
  for select to authenticated
  using (owner_id is null or owner_id = auth.uid());
drop policy if exists fit_exercises_write on public.fit_exercises;
create policy fit_exercises_write on public.fit_exercises
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists fit_routines_own on public.fit_routines;
create policy fit_routines_own on public.fit_routines
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists fit_routine_exercises_own on public.fit_routine_exercises;
create policy fit_routine_exercises_own on public.fit_routine_exercises
  for all to authenticated
  using (exists (select 1 from public.fit_routines r
                 where r.id = routine_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.fit_routines r
                      where r.id = routine_id and r.owner_id = auth.uid()));

drop policy if exists fit_workouts_own on public.fit_workouts;
create policy fit_workouts_own on public.fit_workouts
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists fit_workout_sets_own on public.fit_workout_sets;
create policy fit_workout_sets_own on public.fit_workout_sets
  for all to authenticated
  using (exists (select 1 from public.fit_workouts w
                 where w.id = workout_id and w.owner_id = auth.uid()))
  with check (exists (select 1 from public.fit_workouts w
                      where w.id = workout_id and w.owner_id = auth.uid()));

drop policy if exists fit_body_measurements_own on public.fit_body_measurements;
create policy fit_body_measurements_own on public.fit_body_measurements
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
