import { useEffect, useState, type ReactNode } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import {
  MUSCLES,
  fetchExercises,
  fmtKg,
  muscleLabel,
  type Exercise,
  type ExerciseLite,
  type Measurement,
  type Routine,
  type RoutineExercise,
  type Workout,
  type WorkoutSet,
} from "./fit";

export type DataBundle = {
  routines: Routine[];
  routineExercises: RoutineExercise[];
  workouts: Workout[];
  sets: WorkoutSet[]; // séries dos treinos carregados
  measurements: Measurement[];
};

export type ActiveSet = { weight: string; reps: string; done: boolean };
export type ActiveExercise = {
  exercise: ExerciseLite;
  restSeconds: number;
  targetLabel: string;
  previous: { weight_kg: number | null; reps: number | null }[];
  sets: ActiveSet[];
};
export type ActiveWorkout = {
  name: string;
  routineId: string | null;
  startedAt: number;
  exercises: ActiveExercise[];
};

export function Sheet({
  children,
  onClose,
  label,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="overlay show" onClick={onClose}>
      <div
        className="sheet pb-safe"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function SheetHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sheet-head">
      <h2>{title}</h2>
      <button type="button" className="icon-btn" aria-label="Fechar" onClick={onClose}>
        <X />
      </button>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="ico">{icon}</div>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function ExerciseThumb({
  exercise,
  className,
}: {
  exercise: ExerciseLite;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  if (!exercise.image_url || broken) {
    return (
      <span
        className={className}
        style={{
          display: "grid",
          placeItems: "center",
          background: "var(--surface2)",
          color: "var(--faint)",
          fontWeight: 700,
        }}
        aria-hidden="true"
      >
        {exercise.name.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      className={className}
      src={exercise.image_url}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

export function ExerciseDetail({
  exercise,
  onClose,
}: {
  exercise: Exercise;
  onClose: () => void;
}) {
  return (
    <Sheet onClose={onClose} label={exercise.name}>
      <SheetHead title={exercise.name} onClose={onClose} />
      {exercise.video_url ? (
        <video
          src={exercise.video_url}
          poster={exercise.image_url ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          controls
          aria-label={`Vídeo de execução: ${exercise.name}`}
        />
      ) : exercise.image_url ? (
        <img
          src={exercise.image_url}
          alt={exercise.name}
          style={{ width: "100%", borderRadius: 16, marginTop: 16, aspectRatio: "16/9", objectFit: "cover", background: "var(--poster-bg)" }}
        />
      ) : null}
      <div className="meta-grid">
        <div>
          <small>Músculo</small>
          <b>{muscleLabel(exercise.muscle_primary)}</b>
        </div>
        <div>
          <small>Equipamento</small>
          <b>{exercise.equipment ?? "—"}</b>
        </div>
        <div>
          <small>Também trabalha</small>
          <b>
            {exercise.muscle_secondary.length
              ? exercise.muscle_secondary.map(muscleLabel).join(", ")
              : "—"}
          </b>
        </div>
      </div>
      {exercise.instructions ? <p className="desc">{exercise.instructions}</p> : null}
    </Sheet>
  );
}

/** Busca no catálogo para escolher um exercício (rotina ou treino). */
export function ExercisePicker({
  title,
  excludeIds,
  onPick,
  onClose,
}: {
  title: string;
  excludeIds: Set<string>;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [rows, setRows] = useState<Exercise[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      fetchExercises({ search, muscle, offset: 0, limit: 30 })
        .then((page) => {
          if (!alive) return;
          setRows(page.rows);
          setTotal(page.total);
          setError("");
        })
        .catch((e: unknown) => {
          if (alive) setError(e instanceof Error ? e.message : "Falha ao buscar exercícios.");
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [search, muscle]);

  const loadMore = () => {
    setLoading(true);
    fetchExercises({ search, muscle, offset: rows.length, limit: 30 })
      .then((page) => {
        setRows((prev) => [...prev, ...page.rows]);
        setTotal(page.total);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Falha ao buscar exercícios."),
      )
      .finally(() => setLoading(false));
  };

  return (
    <Sheet onClose={onClose} label={title}>
      <SheetHead title={title} onClose={onClose} />
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="Buscar exercício"
          placeholder="Buscar exercício… ex.: supino, remada"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoComplete="off"
        />
      </label>
      <div className="chips">
        <button
          type="button"
          className={`chip${muscle === null ? " active" : ""}`}
          onClick={() => setMuscle(null)}
        >
          Todos
        </button>
        {MUSCLES.map((m) => (
          <button
            key={m.key}
            type="button"
            className={`chip${muscle === m.key ? " active" : ""}`}
            onClick={() => setMuscle(muscle === m.key ? null : m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {error ? (
        <div className="form-error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="picker-list">
        {rows.map((ex) => {
          const already = excludeIds.has(ex.id);
          return (
            <button
              key={ex.id}
              type="button"
              className="pick-row"
              disabled={already}
              style={already ? { opacity: 0.45 } : undefined}
              onClick={() => onPick(ex)}
              aria-label={already ? `${ex.name} (já adicionado)` : `Adicionar ${ex.name}`}
            >
              <ExerciseThumb exercise={ex} />
              <span className="nm">
                {ex.name}
                <small>
                  {muscleLabel(ex.muscle_primary)}
                  {ex.equipment ? ` · ${ex.equipment}` : ""}
                  {already ? " · já está na lista" : ""}
                </small>
              </span>
              {already ? <Check /> : <Plus />}
            </button>
          );
        })}
        {!loading && rows.length === 0 && !error ? (
          <p className="sub" style={{ padding: "24px 0", textAlign: "center" }}>
            Nenhum exercício encontrado com esse filtro.
          </p>
        ) : null}
      </div>
      {rows.length < total ? (
        <button type="button" className="btn btn-ghost btn-block load-more" onClick={loadMore} disabled={loading}>
          {loading ? "Carregando…" : `Carregar mais (${rows.length} de ${total})`}
        </button>
      ) : loading ? (
        <p className="sub" style={{ textAlign: "center", padding: 16 }}>
          Carregando…
        </p>
      ) : null}
    </Sheet>
  );
}

// ---------- Cálculos sobre séries reais ----------

export function setVolume(s: WorkoutSet): number {
  return s.completed && s.weight_kg && s.reps ? s.weight_kg * s.reps : 0;
}

export type PersonalRecord = {
  exerciseId: string;
  name: string;
  imageUrl: string | null;
  weight: number;
  reps: number;
  date: string;
};

export function personalRecords(sets: WorkoutSet[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const s of sets) {
    if (!s.completed || !s.weight_kg || !s.reps) continue;
    const cur = best.get(s.exercise_id);
    if (!cur || s.weight_kg > cur.weight) {
      best.set(s.exercise_id, {
        exerciseId: s.exercise_id,
        name: s.exercise?.name ?? "Exercício",
        imageUrl: s.exercise?.image_url ?? null,
        weight: s.weight_kg,
        reps: s.reps,
        date: s.created_at,
      });
    }
  }
  return [...best.values()].sort((a, b) => b.weight - a.weight);
}

export function targetLabel(re: RoutineExercise): string {
  const reps =
    re.target_reps_min && re.target_reps_max
      ? re.target_reps_min === re.target_reps_max
        ? `${re.target_reps_min}`
        : `${re.target_reps_min}–${re.target_reps_max}`
      : re.target_reps_min
        ? `${re.target_reps_min}+`
        : "livre";
  return `${re.target_sets} × ${reps}`;
}

export function prevLabel(prev?: { weight_kg: number | null; reps: number | null }): string {
  if (!prev || prev.reps === null) return "—";
  return prev.weight_kg ? `${fmtKg(prev.weight_kg)} × ${prev.reps}` : `${prev.reps} reps`;
}
