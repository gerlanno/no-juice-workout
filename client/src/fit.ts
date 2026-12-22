// Camada de dados: fala com o Supabase do usuário através das ações do
// servidor (proxy com whitelist fit_*). O navegador nunca chama o Supabase
// direto — o CSP da versão web bloquearia.
import { api } from "./api";

export type Session = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  email: string;
};

const SESSION_KEY = "app-treino-supabase-session";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return s.access_token && s.refresh_token ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* armazenamento indisponível: sessão vive só em memória */
  }
}

export function userIdFromToken(token: string): string {
  try {
    const part = token.split(".")[1] ?? "";
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
    return (JSON.parse(json) as { sub?: string }).sub ?? "";
  } catch {
    return "";
  }
}

let session: Session | null = loadSession();
let onSessionLost: (() => void) | null = null;

export function setSession(s: Session | null) {
  session = s;
  saveSession(s);
}
export function getSession(): Session | null {
  return session;
}
export function setOnSessionLost(fn: () => void) {
  onSessionLost = fn;
}

async function freshToken(): Promise<string> {
  if (!session) throw new Error("Você precisa entrar de novo.");
  if (session.expires_at * 1000 < Date.now() + 60_000) {
    const res = await api.sbRefresh({ refresh_token: session.refresh_token });
    if (res.ok && res.session) {
      setSession(res.session);
    } else {
      setSession(null);
      onSessionLost?.();
      throw new Error("Sua sessão expirou. Entre de novo.");
    }
  }
  return session.access_token;
}

function errorMessage(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string; details?: string; hint?: string };
    if (status === 401 || status === 403) return "Sua sessão expirou. Entre de novo.";
    return parsed.message ?? `O servidor recusou a operação (HTTP ${status}).`;
  } catch {
    return status === 0
      ? "Sem conexão com o servidor. Confira a internet e tente de novo."
      : `O servidor recusou a operação (HTTP ${status}).`;
  }
}

/** Chamada REST ao Supabase via proxy. Devolve o JSON já parseado. */
export async function sb<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  prefer?: string,
): Promise<T> {
  const token = await freshToken();
  const res = await api.sbRequest({
    access_token: token,
    method,
    path,
    body: body === undefined ? null : JSON.stringify(body),
    prefer: prefer ?? null,
  });
  if (res.status < 200 || res.status >= 300) {
    if (res.status === 401) {
      setSession(null);
      onSessionLost?.();
    }
    throw new Error(errorMessage(res.status, res.body));
  }
  if (!res.body) return null as T;
  return JSON.parse(res.body) as T;
}

export const enc = encodeURIComponent;

// ---------- Tipos das tabelas fit_* ----------

export type Exercise = {
  id: string;
  name: string;
  slug: string | null;
  muscle_primary: string;
  muscle_secondary: string[];
  equipment: string | null;
  category: string;
  video_url: string | null;
  image_url: string | null;
  instructions: string | null;
};

export type ExerciseLite = Pick<
  Exercise,
  "id" | "name" | "muscle_primary" | "equipment" | "image_url" | "video_url"
>;

export type Routine = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  position: number;
  archived: boolean;
  created_at: string;
};

export type RoutineExercise = {
  id: string;
  routine_id: string;
  exercise_id: string;
  position: number;
  target_sets: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
  rest_seconds: number;
  exercise: ExerciseLite | null;
};

export type Workout = {
  id: string;
  owner_id: string;
  routine_id: string | null;
  name: string;
  started_at: string;
  finished_at: string | null;
  notes: string | null;
};

export type WorkoutSet = {
  id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  set_number: number;
  set_type: string;
  weight_kg: number | null;
  reps: number | null;
  completed: boolean;
  created_at: string;
  exercise?: ExerciseLite | null;
};

export type Measurement = {
  id: string;
  owner_id: string;
  measured_at: string;
  weight_kg: number | null;
  created_at: string;
};

// muscle_primary vem em inglês do catálogo; equipment já vem em pt-BR.
export const MUSCLES: { key: string; label: string }[] = [
  { key: "Chest", label: "Peitoral" },
  { key: "Back", label: "Costas" },
  { key: "Quadriceps", label: "Quadríceps" },
  { key: "Hamstrings", label: "Posteriores" },
  { key: "Glutes", label: "Glúteos" },
  { key: "Shoulders", label: "Ombros" },
  { key: "Biceps", label: "Bíceps" },
  { key: "Triceps", label: "Tríceps" },
  { key: "Calves", label: "Panturrilhas" },
  { key: "Core", label: "Core" },
  { key: "Forearms", label: "Antebraços" },
  { key: "Trapezius", label: "Trapézio" },
  { key: "Lower Back", label: "Lombar" },
  { key: "Adductors", label: "Adutores" },
  { key: "Neck", label: "Pescoço" },
  { key: "Tibialis", label: "Tibial anterior" },
];

export function muscleLabel(key: string): string {
  return MUSCLES.find((m) => m.key === key)?.label ?? key;
}

// ---------- Consultas ----------

const EXERCISE_COLS =
  "id,name,slug,muscle_primary,muscle_secondary,equipment,category,video_url,image_url,instructions";
const EXERCISE_LITE = "id,name,muscle_primary,equipment,image_url,video_url";

export async function fetchRoutines(): Promise<Routine[]> {
  return sb<Routine[]>(
    "GET",
    "rest/v1/fit_routines?select=*&archived=eq.false&order=position.asc,created_at.asc",
  );
}

export async function fetchRoutineExercises(): Promise<RoutineExercise[]> {
  return sb<RoutineExercise[]>(
    "GET",
    `rest/v1/fit_routine_exercises?select=*,exercise:fit_exercises(${EXERCISE_LITE})&order=position.asc`,
  );
}

export async function fetchWorkouts(limit = 120): Promise<Workout[]> {
  return sb<Workout[]>(
    "GET",
    `rest/v1/fit_workouts?select=*&order=started_at.desc&limit=${limit}`,
  );
}

export async function fetchSetsForWorkouts(ids: string[]): Promise<WorkoutSet[]> {
  if (!ids.length) return [];
  return sb<WorkoutSet[]>(
    "GET",
    `rest/v1/fit_workout_sets?select=*,exercise:fit_exercises(${EXERCISE_LITE})&workout_id=in.(${ids.join(",")})&order=position.asc,set_number.asc&limit=3000`,
  );
}

export async function fetchAllCompletedSets(limit = 3000): Promise<WorkoutSet[]> {
  return sb<WorkoutSet[]>(
    "GET",
    `rest/v1/fit_workout_sets?select=*,exercise:fit_exercises(${EXERCISE_LITE})&completed=eq.true&order=created_at.desc&limit=${limit}`,
  );
}

/** Último desempenho (séries da sessão mais recente) por exercício. */
export async function fetchPreviousSets(
  exerciseIds: string[],
): Promise<Map<string, { weight_kg: number | null; reps: number | null }[]>> {
  const map = new Map<string, { weight_kg: number | null; reps: number | null }[]>();
  if (!exerciseIds.length) return map;
  const rows = await sb<WorkoutSet[]>(
    "GET",
    `rest/v1/fit_workout_sets?select=*&exercise_id=in.(${exerciseIds.join(",")})&completed=eq.true&order=created_at.desc&limit=600`,
  );
  const latestWorkout = new Map<string, string>();
  for (const r of rows) {
    if (!latestWorkout.has(r.exercise_id)) latestWorkout.set(r.exercise_id, r.workout_id);
  }
  for (const r of rows) {
    if (latestWorkout.get(r.exercise_id) !== r.workout_id) continue;
    const list = map.get(r.exercise_id) ?? [];
    list.push({ weight_kg: r.weight_kg, reps: r.reps });
    map.set(r.exercise_id, list);
  }
  return map;
}

export type ExercisePage = { rows: Exercise[]; total: number };

export async function fetchExercises(opts: {
  search: string;
  muscle: string | null;
  offset: number;
  limit: number;
}): Promise<ExercisePage> {
  const filters: string[] = [];
  if (opts.muscle) filters.push(`muscle_primary=eq.${enc(opts.muscle)}`);
  const term = opts.search.trim().replace(/[%*,()]/g, " ").trim();
  if (term) filters.push(`name=ilike.${enc(`*${term}*`)}`);
  const where = filters.length ? `&${filters.join("&")}` : "";
  const [rows, ids] = await Promise.all([
    sb<Exercise[]>(
      "GET",
      `rest/v1/fit_exercises?select=${EXERCISE_COLS}${where}&order=name.asc&limit=${opts.limit}&offset=${opts.offset}`,
    ),
    sb<{ id: string }[]>("GET", `rest/v1/fit_exercises?select=id${where}&limit=1000`),
  ]);
  return { rows, total: ids.length };
}

export async function fetchMeasurements(): Promise<Measurement[]> {
  return sb<Measurement[]>(
    "GET",
    "rest/v1/fit_body_measurements?select=*&order=measured_at.desc&limit=90",
  );
}

// ---------- Formatação ----------

export function fmtKg(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function fmtInt(v: number): string {
  return Math.round(v).toLocaleString("pt-BR");
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}:${String(m % 60).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function fmtElapsed(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function parseNum(text: string): number | null {
  const v = Number(text.replace(",", "."));
  return text.trim() === "" || Number.isNaN(v) ? null : v;
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // segunda = 0
  x.setDate(x.getDate() - dow);
  return x;
}

export function epley1rm(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}
