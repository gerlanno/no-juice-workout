import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarCheck,
  Check,
  ChevronDown,
  ClipboardList,
  Dumbbell,
  Flame,
  LibraryBig,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Trophy,
  Weight,
} from "lucide-react";
import {
  MUSCLES,
  enc,
  epley1rm,
  fetchExercises,
  fmtInt,
  fmtKg,
  getSession,
  muscleLabel,
  parseNum,
  sameDay,
  sb,
  startOfWeek,
  userIdFromToken,
  type Exercise,
  type ExerciseLite,
  type Routine,
} from "./fit";
import {
  EmptyState,
  ExerciseDetail,
  ExercisePicker,
  ExerciseThumb,
  Sheet,
  SheetHead,
  personalRecords,
  setVolume,
  targetLabel,
  type DataBundle,
} from "./shared";

export type Screen = "home" | "routines" | "library" | "progress" | "workout";

// ============================== HOJE ==============================

export function HomeScreen({
  data,
  hasActive,
  onResume,
  onStartRoutine,
  onStartFree,
  onGo,
}: {
  data: DataBundle;
  hasActive: boolean;
  onResume: () => void;
  onStartRoutine: (routine: Routine) => void;
  onStartFree: () => void;
  onGo: (screen: Screen) => void;
}) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const todayLine = now.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const weekStart = startOfWeek(now);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
  const trainedOn = (d: Date) =>
    data.workouts.some((w) => sameDay(new Date(w.started_at), d));
  const weekWorkouts = data.workouts.filter(
    (w) => new Date(w.started_at) >= weekStart,
  );
  const weekIds = new Set(weekWorkouts.map((w) => w.id));
  const weekVolume = data.sets
    .filter((s) => weekIds.has(s.workout_id))
    .reduce((acc, s) => acc + setVolume(s), 0);

  // Semanas seguidas com pelo menos um treino (contando a atual ou a passada).
  let streak = 0;
  {
    let cursor = startOfWeek(now);
    const hasInWeek = (start: Date) => {
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      return data.workouts.some((w) => {
        const t = new Date(w.started_at);
        return t >= start && t < end;
      });
    };
    if (!hasInWeek(cursor)) cursor.setDate(cursor.getDate() - 7);
    while (hasInWeek(cursor)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 7);
    }
  }

  const lastWorkout = data.workouts[0] ?? null;
  const nextRoutine = useMemo(() => {
    if (!data.routines.length) return null;
    if (lastWorkout?.routine_id) {
      const idx = data.routines.findIndex((r) => r.id === lastWorkout.routine_id);
      if (idx >= 0) return data.routines[(idx + 1) % data.routines.length] ?? null;
    }
    return data.routines[0] ?? null;
  }, [data.routines, lastWorkout]);

  const nextItems = nextRoutine
    ? data.routineExercises.filter((re) => re.routine_id === nextRoutine.id)
    : [];
  const lastSets = lastWorkout
    ? data.sets.filter((s) => s.workout_id === lastWorkout.id && s.completed)
    : [];
  const lastVolume = lastSets.reduce((acc, s) => acc + setVolume(s), 0);
  const lastDuration =
    lastWorkout?.finished_at
      ? Math.round(
          (new Date(lastWorkout.finished_at).getTime() -
            new Date(lastWorkout.started_at).getTime()) /
            60000,
        )
      : null;
  const prs = personalRecords(data.sets).slice(0, 4);
  const dayNames = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

  return (
    <section className="screen">
      <h1>
        {greeting}. Bora treinar
      </h1>
      <p className="sub" style={{ textTransform: "capitalize" }}>
        {todayLine}
      </p>

      <div className="week" aria-label="Sua semana">
        {weekDays.map((d, i) => (
          <div
            key={d.toISOString()}
            className={`day${trainedOn(d) ? " done" : ""}${sameDay(d, now) ? " today" : ""}`}
          >
            <small>{dayNames[i]}</small>
            <b>{d.getDate()}</b>
            <span className="dot">{trainedOn(d) ? <Check /> : null}</span>
          </div>
        ))}
      </div>

      <div className="stats">
        <div className="stat">
          <small>
            <Flame />
            Sequência
          </small>
          <b>
            {streak} <em>{streak === 1 ? "semana" : "semanas"}</em>
          </b>
          <p>{streak > 0 ? "seguidas treinando" : "treine hoje pra começar"}</p>
        </div>
        <div className="stat">
          <small>
            <CalendarCheck />
            Esta semana
          </small>
          <b>
            {weekWorkouts.length} <em>{weekWorkouts.length === 1 ? "treino" : "treinos"}</em>
          </b>
          <p>
            {weekWorkouts.length === 0
              ? "nenhum ainda nesta semana"
              : "registrados de segunda pra cá"}
          </p>
        </div>
        <div className="stat">
          <small>
            <Weight />
            Volume da semana
          </small>
          <b>
            {fmtInt(weekVolume)} <em>kg</em>
          </b>
          <p>somando todas as séries concluídas</p>
        </div>
      </div>

      {hasActive ? (
        <div className="section">
          <div className="next">
            <div className="next-head">
              <span className="tag">Em andamento</span>
              <h2>Treino aberto</h2>
            </div>
            <p className="next-meta">Você tem um treino começado e ainda não finalizado.</p>
            <div className="next-foot">
              <button type="button" className="btn btn-lime" onClick={onResume}>
                <Play />
                Continuar treino
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="section">
        <div className="section-head">
          <h2>Próximo treino</h2>
          {nextRoutine ? <span className="hint">na sequência das suas rotinas</span> : null}
        </div>
        {nextRoutine ? (
          <div className="next">
            <div className="next-head">
              <h2>{nextRoutine.name}</h2>
            </div>
            {nextRoutine.description ? (
              <p className="next-meta">{nextRoutine.description}</p>
            ) : null}
            {nextItems.length ? (
              <ul className="next-list">
                {nextItems.map((re) =>
                  re.exercise ? (
                    <li key={re.id}>
                      <ExerciseThumb exercise={re.exercise} />
                      <span className="nm">
                        {re.exercise.name}
                        <small>{muscleLabel(re.exercise.muscle_primary)}</small>
                      </span>
                      <span className="sr">{targetLabel(re)}</span>
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="next-meta" style={{ paddingTop: 12 }}>
                Essa rotina ainda não tem exercícios. Edite em Rotinas pra adicionar.
              </p>
            )}
            <div className="next-foot">
              <button
                type="button"
                className="btn btn-lime"
                onClick={() => onStartRoutine(nextRoutine)}
              >
                <Play />
                Iniciar treino
              </button>
              <button type="button" className="btn btn-ghost" onClick={onStartFree}>
                Treino livre
              </button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList />}
            title="Nenhuma rotina ainda"
            text="Monte sua primeira rotina (Treino A, B, C…) com exercícios do catálogo, ou comece um treino livre agora e registre o que fizer."
            action={
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-lime" onClick={() => onGo("routines")}>
                  <Plus />
                  Criar primeira rotina
                </button>
                <button type="button" className="btn btn-ghost" onClick={onStartFree}>
                  Treino livre
                </button>
              </div>
            }
          />
        )}
      </div>

      <div className="section last-grid">
        <div>
          <div className="section-head">
            <h2>Último treino</h2>
            {lastWorkout ? (
              <span className="hint">
                {new Date(lastWorkout.started_at).toLocaleDateString("pt-BR", {
                  day: "numeric",
                  month: "short",
                })}
              </span>
            ) : null}
          </div>
          <div className="panel">
            {lastWorkout ? (
              <>
                <div className="rowline">
                  <span className="l">Treino</span>
                  <span className="r">{lastWorkout.name}</span>
                </div>
                <div className="rowline">
                  <span className="l">Séries concluídas</span>
                  <span className="r">{lastSets.length}</span>
                </div>
                <div className="rowline">
                  <span className="l">Volume total</span>
                  <span className="r">{fmtInt(lastVolume)} kg</span>
                </div>
                {lastDuration !== null ? (
                  <div className="rowline">
                    <span className="l">Duração</span>
                    <span className="r">{lastDuration} min</span>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="sub">
                Nenhum treino registrado ainda. O primeiro aparece aqui assim que você
                finalizar.
              </p>
            )}
          </div>
        </div>
        <div>
          <div className="section-head">
            <h2>Recordes</h2>
          </div>
          <div className="panel">
            {prs.length ? (
              prs.map((pr) => (
                <div className="pr" key={pr.exerciseId}>
                  <span className="ico">
                    <Trophy />
                  </span>
                  <span className="nm">
                    {pr.name}
                    <small>
                      {new Date(pr.date).toLocaleDateString("pt-BR", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </small>
                  </span>
                  <b>
                    {fmtKg(pr.weight)} <em>kg × {pr.reps}</em>
                  </b>
                </div>
              ))
            ) : (
              <p className="sub">
                Seus recordes de carga aparecem aqui conforme você registra séries.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================== ROTINAS ==============================

type EditorItem = {
  exercise: ExerciseLite;
  sets: string;
  repsMin: string;
  repsMax: string;
  rest: string;
};

type EditorState = {
  id: string | null;
  name: string;
  description: string;
  items: EditorItem[];
};

export function RoutinesScreen({
  data,
  reload,
  onStartRoutine,
}: {
  data: DataBundle;
  reload: () => Promise<void>;
  onStartRoutine: (routine: Routine) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const openEditor = (routine: Routine | null) => {
    setError("");
    setConfirmDelete(false);
    if (!routine) {
      setEditor({ id: null, name: "", description: "", items: [] });
      return;
    }
    setEditor({
      id: routine.id,
      name: routine.name,
      description: routine.description ?? "",
      items: data.routineExercises
        .filter((re) => re.routine_id === routine.id && re.exercise)
        .map((re) => ({
          exercise: re.exercise as ExerciseLite,
          sets: String(re.target_sets),
          repsMin: re.target_reps_min ? String(re.target_reps_min) : "",
          repsMax: re.target_reps_max ? String(re.target_reps_max) : "",
          rest: String(re.rest_seconds),
        })),
    });
  };

  const save = async () => {
    if (!editor) return;
    if (!editor.name.trim()) {
      setError("Dê um nome pra rotina, ex.: Treino A — Peito e tríceps.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const ownerId = userIdFromToken(getSession()?.access_token ?? "");
      let routineId = editor.id;
      if (routineId) {
        await sb("PATCH", `rest/v1/fit_routines?id=eq.${enc(routineId)}`, {
          name: editor.name.trim(),
          description: editor.description.trim() || null,
          updated_at: new Date().toISOString(),
        });
      } else {
        const created = await sb<Routine[]>(
          "POST",
          "rest/v1/fit_routines",
          {
            owner_id: ownerId,
            name: editor.name.trim(),
            description: editor.description.trim() || null,
            position: data.routines.length,
          },
          "return=representation",
        );
        routineId = created[0]?.id ?? null;
        if (!routineId) throw new Error("Não consegui criar a rotina. Tente de novo.");
      }
      await sb("DELETE", `rest/v1/fit_routine_exercises?routine_id=eq.${enc(routineId)}`);
      if (editor.items.length) {
        await sb(
          "POST",
          "rest/v1/fit_routine_exercises",
          editor.items.map((item, i) => ({
            routine_id: routineId,
            exercise_id: item.exercise.id,
            position: i,
            target_sets: Math.max(1, Math.round(parseNum(item.sets) ?? 3)),
            target_reps_min: parseNum(item.repsMin)
              ? Math.round(parseNum(item.repsMin) as number)
              : null,
            target_reps_max: parseNum(item.repsMax)
              ? Math.round(parseNum(item.repsMax) as number)
              : null,
            rest_seconds: Math.max(0, Math.round(parseNum(item.rest) ?? 90)),
          })),
        );
      }
      await reload();
      setEditor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar a rotina.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editor?.id) return;
    setSaving(true);
    try {
      await sb("DELETE", `rest/v1/fit_routines?id=eq.${enc(editor.id)}`);
      await reload();
      setEditor(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao excluir a rotina.");
    } finally {
      setSaving(false);
    }
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    if (!editor) return;
    const items = [...editor.items];
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const [moved] = items.splice(index, 1);
    if (moved) items.splice(target, 0, moved);
    setEditor({ ...editor, items });
  };

  const patchItem = (index: number, patch: Partial<EditorItem>) => {
    if (!editor) return;
    setEditor({
      ...editor,
      items: editor.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    });
  };

  return (
    <section className="screen">
      <h1>Rotinas</h1>
      <p className="sub">
        Monte seus treinos uma vez e inicie com um toque. Séries, reps alvo e descanso de
        cada exercício ficam salvos aqui.
      </p>

      {data.routines.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title="Nenhuma rotina ainda"
          text="Crie a primeira: dê um nome (Treino A, Push, Pernas…) e adicione exercícios do catálogo com séries e reps alvo."
          action={
            <button type="button" className="btn btn-lime" onClick={() => openEditor(null)}>
              <Plus />
              Criar primeira rotina
            </button>
          }
        />
      ) : (
        <>
          <div className="section">
            {data.routines.map((routine) => {
              const items = data.routineExercises.filter(
                (re) => re.routine_id === routine.id,
              );
              const open = openId === routine.id;
              return (
                <div className={`routine${open ? " open" : ""}`} key={routine.id}>
                  <button
                    type="button"
                    className="routine-head"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : routine.id)}
                  >
                    <span className="letter">{routine.name.replace(/^treino\s*/i, "").slice(0, 1).toUpperCase() || "T"}</span>
                    <span className="t">
                      <b>{routine.name}</b>
                      <small>
                        {items.length} {items.length === 1 ? "exercício" : "exercícios"}
                        {routine.description ? ` · ${routine.description}` : ""}
                      </small>
                    </span>
                    <ChevronDown className="chev" />
                  </button>
                  {open ? (
                    <div className="routine-body">
                      {items.length ? (
                        <ul>
                          {items.map((re) =>
                            re.exercise ? (
                              <li key={re.id}>
                                <ExerciseThumb exercise={re.exercise} />
                                <span className="nm">
                                  {re.exercise.name}
                                  <small>{muscleLabel(re.exercise.muscle_primary)}</small>
                                </span>
                                <span className="sr">
                                  {targetLabel(re)}
                                  <small>descanso {re.rest_seconds}s</small>
                                </span>
                              </li>
                            ) : null,
                          )}
                        </ul>
                      ) : (
                        <p className="sub">Sem exercícios ainda. Edite pra adicionar.</p>
                      )}
                      <div className="routine-actions">
                        <button
                          type="button"
                          className="btn btn-lime"
                          onClick={() => onStartRoutine(routine)}
                        >
                          <Play />
                          Iniciar
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => openEditor(routine)}
                        >
                          <Pencil />
                          Editar
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => openEditor(null)}>
            <Plus />
            Nova rotina
          </button>
        </>
      )}

      {editor ? (
        <Sheet onClose={() => setEditor(null)} label={editor.id ? "Editar rotina" : "Nova rotina"}>
          <SheetHead title={editor.id ? "Editar rotina" : "Nova rotina"} onClose={() => setEditor(null)} />
          <label className="field-label" htmlFor="routine-name">
            Nome da rotina
          </label>
          <input
            id="routine-name"
            className="field"
            placeholder="Ex.: Treino A — Peito, ombro e tríceps"
            value={editor.name}
            maxLength={120}
            onChange={(e) => setEditor({ ...editor, name: e.target.value })}
          />
          <label className="field-label" htmlFor="routine-desc">
            Descrição (opcional)
          </label>
          <input
            id="routine-desc"
            className="field"
            placeholder="Ex.: Empurrar"
            value={editor.description}
            maxLength={200}
            onChange={(e) => setEditor({ ...editor, description: e.target.value })}
          />

          <div className="section-head" style={{ marginTop: 26 }}>
            <h2>Exercícios</h2>
            <span className="hint">{editor.items.length} na rotina</span>
          </div>
          {editor.items.length === 0 ? (
            <p className="sub">Nenhum exercício ainda. Adicione do catálogo abaixo.</p>
          ) : (
            editor.items.map((item, i) => (
              <div className="editor-row" key={`${item.exercise.id}-${i}`}>
                <div className="top">
                  <ExerciseThumb exercise={item.exercise} />
                  <span className="nm">
                    {item.exercise.name}
                    <small>{muscleLabel(item.exercise.muscle_primary)}</small>
                  </span>
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label={`Mover ${item.exercise.name} para cima`}
                    disabled={i === 0}
                    onClick={() => moveItem(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    aria-label={`Mover ${item.exercise.name} para baixo`}
                    disabled={i === editor.items.length - 1}
                    onClick={() => moveItem(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    type="button"
                    className="mini-btn danger"
                    aria-label={`Remover ${item.exercise.name} da rotina`}
                    onClick={() =>
                      setEditor({ ...editor, items: editor.items.filter((_, j) => j !== i) })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
                <div className="target-grid">
                  <label>
                    Séries
                    <input
                      inputMode="numeric"
                      aria-label={`Séries alvo de ${item.exercise.name}`}
                      value={item.sets}
                      onChange={(e) => patchItem(i, { sets: e.target.value })}
                    />
                  </label>
                  <label>
                    Reps mín.
                    <input
                      inputMode="numeric"
                      aria-label={`Repetições mínimas de ${item.exercise.name}`}
                      value={item.repsMin}
                      onChange={(e) => patchItem(i, { repsMin: e.target.value })}
                    />
                  </label>
                  <label>
                    Reps máx.
                    <input
                      inputMode="numeric"
                      aria-label={`Repetições máximas de ${item.exercise.name}`}
                      value={item.repsMax}
                      onChange={(e) => patchItem(i, { repsMax: e.target.value })}
                    />
                  </label>
                  <label>
                    Descanso (s)
                    <input
                      inputMode="numeric"
                      aria-label={`Descanso em segundos após ${item.exercise.name}`}
                      value={item.rest}
                      onChange={(e) => patchItem(i, { rest: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            ))
          )}

          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ marginTop: 16 }}
            onClick={() => setPicking(true)}
          >
            <Plus />
            Adicionar exercício
          </button>

          {error ? (
            <div className="form-error" role="alert">
              {error}
            </div>
          ) : null}

          <button
            type="button"
            className="btn btn-lime btn-block"
            style={{ marginTop: 18 }}
            onClick={save}
            disabled={saving}
          >
            <Check />
            {saving ? "Salvando…" : "Salvar rotina"}
          </button>

          {editor.id ? (
            confirmDelete ? (
              <div className="confirm-box">
                <p>
                  Excluir “{editor.name}”? Os treinos já registrados continuam no histórico.
                </p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-danger btn-sm" onClick={remove} disabled={saving}>
                    <Trash2 />
                    Excluir rotina
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-danger btn-block"
                style={{ marginTop: 12 }}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 />
                Excluir rotina
              </button>
            )
          ) : null}
        </Sheet>
      ) : null}

      {picking && editor ? (
        <ExercisePicker
          title="Adicionar exercício"
          excludeIds={new Set(editor.items.map((i) => i.exercise.id))}
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setEditor({
              ...editor,
              items: [
                ...editor.items,
                { exercise: ex, sets: "3", repsMin: "8", repsMax: "12", rest: "90" },
              ],
            });
            setPicking(false);
          }}
        />
      ) : null}
    </section>
  );
}

// ============================== BIBLIOTECA ==============================

export function LibraryScreen() {
  const [search, setSearch] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [rows, setRows] = useState<Exercise[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<Exercise | null>(null);
  const PAGE = 24;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      fetchExercises({ search, muscle, offset: 0, limit: PAGE })
        .then((page) => {
          if (!alive) return;
          setRows(page.rows);
          setTotal(page.total);
          setError("");
        })
        .catch((e: unknown) => {
          if (alive) setError(e instanceof Error ? e.message : "Falha ao carregar o catálogo.");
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
    fetchExercises({ search, muscle, offset: rows.length, limit: PAGE })
      .then((page) => {
        setRows((prev) => [...prev, ...page.rows]);
        setTotal(page.total);
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Falha ao carregar o catálogo."),
      )
      .finally(() => setLoading(false));
  };

  return (
    <section className="screen">
      <h1>Biblioteca</h1>
      <p className="sub">Catálogo completo com vídeo de execução, filtrável por grupo muscular.</p>
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="Buscar exercício na biblioteca"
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
      <p className="lib-count">
        {loading && rows.length === 0
          ? "Carregando catálogo…"
          : `${total} ${total === 1 ? "exercício" : "exercícios"}${muscle ? ` de ${muscleLabel(muscle).toLowerCase()}` : ""}${search.trim() ? ` para “${search.trim()}”` : ""}`}
      </p>
      {error ? (
        <div className="form-error" role="alert">
          {error}
        </div>
      ) : null}
      <div className="lib-grid">
        {rows.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="ex-card"
            onClick={() => setDetail(ex)}
            aria-label={`Ver detalhes de ${ex.name}`}
          >
            <ExerciseThumb exercise={ex} />
            <span className="b">
              <span className="muscle">{muscleLabel(ex.muscle_primary)}</span>
              <b>{ex.name}</b>
              <small>{ex.equipment ?? ""}</small>
            </span>
          </button>
        ))}
        {!loading && rows.length === 0 && !error ? (
          <div className="empty">
            <LibraryBig style={{ margin: "0 auto 10px", color: "var(--lime)" }} />
            Nenhum exercício encontrado. Tente outro nome ou limpe o filtro de músculo.
          </div>
        ) : null}
      </div>
      {rows.length < total ? (
        <button type="button" className="btn btn-ghost btn-block load-more" onClick={loadMore} disabled={loading}>
          {loading ? "Carregando…" : `Carregar mais (${rows.length} de ${total})`}
        </button>
      ) : null}
      {detail ? <ExerciseDetail exercise={detail} onClose={() => setDetail(null)} /> : null}
    </section>
  );
}

// ============================== PROGRESSO ==============================

function LineChart({
  points,
  unit,
}: {
  points: { label: string; value: number }[];
  unit: string;
}) {
  if (points.length < 2) {
    return (
      <p className="sub" style={{ padding: "18px 0" }}>
        Registre esse exercício em pelo menos dois treinos pra ver a linha de evolução.
      </p>
    );
  }
  const W = 640;
  const H = 220;
  const PAD = 34;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => PAD + (i * (W - PAD * 2)) / (points.length - 1);
  const y = (v: number) => H - 30 - ((v - min) / span) * (H - 70);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join(" ");
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Gráfico de evolução: de ${fmtKg(points[0]?.value)} ${unit} para ${fmtKg(points[points.length - 1]?.value)} ${unit}`}
    >
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={PAD}
          x2={W - PAD}
          y1={H * f}
          y2={H * f}
          stroke="var(--line-soft)"
          strokeWidth="1"
        />
      ))}
      <path d={path} fill="none" stroke="var(--lime)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r="5" fill="var(--bg)" stroke="var(--lime)" strokeWidth="3" />
          <text x={x(i)} y={y(p.value) - 12} textAnchor="middle" fill="var(--text)" fontSize="14" fontWeight="600">
            {fmtKg(p.value)}
          </text>
          <text x={x(i)} y={H - 8} textAnchor="middle" fill="var(--faint)" fontSize="12">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function ProgressScreen({
  data,
  reload,
}: {
  data: DataBundle;
  reload: () => Promise<void>;
}) {
  const completed = useMemo(
    () => data.sets.filter((s) => s.completed && s.weight_kg && s.reps),
    [data.sets],
  );
  const exerciseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of completed) {
      if (!map.has(s.exercise_id)) map.set(s.exercise_id, s.exercise?.name ?? "Exercício");
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [completed]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected =
    exerciseOptions.find((o) => o.id === selectedId) ?? exerciseOptions[0] ?? null;

  const [weightInput, setWeightInput] = useState("");
  const [weightError, setWeightError] = useState("");
  const [weightSaving, setWeightSaving] = useState(false);

  const sessions = useMemo(() => {
    if (!selected) return [];
    const byWorkout = new Map<string, typeof completed>();
    for (const s of completed.filter((x) => x.exercise_id === selected.id)) {
      const list = byWorkout.get(s.workout_id) ?? [];
      list.push(s);
      byWorkout.set(s.workout_id, list);
    }
    return [...byWorkout.entries()]
      .map(([workoutId, sets]) => {
        const workout = data.workouts.find((w) => w.id === workoutId);
        const date = workout ? new Date(workout.started_at) : new Date(sets[0]?.created_at ?? 0);
        return {
          workoutId,
          date,
          maxWeight: Math.max(...sets.map((s) => s.weight_kg ?? 0)),
          volume: sets.reduce((acc, s) => acc + setVolume(s), 0),
          best: sets.reduce((a, b) => ((b.weight_kg ?? 0) > (a.weight_kg ?? 0) ? b : a)),
        };
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [completed, selected, data.workouts]);

  const lastSession = sessions[sessions.length - 1] ?? null;
  const firstSession = sessions[0] ?? null;
  const bestOverall = sessions.length
    ? sessions.reduce((a, b) => (b.maxWeight > a.maxWeight ? b : a))
    : null;
  const prs = personalRecords(data.sets);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const firstDow = (monthStart.getDay() + 6) % 7;
  const trainedDays = new Set(
    data.workouts
      .map((w) => new Date(w.started_at))
      .filter((d) => d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear())
      .map((d) => d.getDate()),
  );

  const weightPoints = [...data.measurements]
    .filter((m) => m.weight_kg)
    .reverse()
    .map((m) => ({
      label: new Date(`${m.measured_at}T12:00:00`).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }),
      value: m.weight_kg as number,
    }));
  const currentWeight = data.measurements.find((m) => m.weight_kg)?.weight_kg ?? null;

  const saveWeight = async () => {
    const value = parseNum(weightInput);
    if (!value || value <= 0 || value > 500) {
      setWeightError("Informe seu peso em kg, ex.: 82,4.");
      return;
    }
    setWeightSaving(true);
    setWeightError("");
    try {
      const ownerId = userIdFromToken(getSession()?.access_token ?? "");
      const today = new Date();
      const measuredAt = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      await sb(
        "POST",
        "rest/v1/fit_body_measurements?on_conflict=owner_id,measured_at",
        { owner_id: ownerId, measured_at: measuredAt, weight_kg: value },
        "resolution=merge-duplicates,return=representation",
      );
      setWeightInput("");
      await reload();
    } catch (e) {
      setWeightError(e instanceof Error ? e.message : "Falha ao salvar o peso.");
    } finally {
      setWeightSaving(false);
    }
  };

  return (
    <section className="screen">
      <h1>Progresso</h1>
      <p className="sub">Carga máxima por exercício, recordes, calendário e peso corporal.</p>

      {exerciseOptions.length === 0 ? (
        <EmptyState
          icon={<Dumbbell />}
          title="Sem séries registradas ainda"
          text="Finalize seu primeiro treino com séries concluídas e a evolução de carga de cada exercício aparece aqui."
        />
      ) : (
        <>
          <div className="chips">
            {exerciseOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip${selected?.id === opt.id ? " active" : ""}`}
                onClick={() => setSelectedId(opt.id)}
              >
                {opt.name}
              </button>
            ))}
          </div>
          <div className="chart-panel">
            <div className="chart-head">
              <div>
                <div className="big">
                  {bestOverall ? fmtKg(bestOverall.maxWeight) : "—"} <em>kg</em>
                </div>
                <p className="sub">{selected?.name} · carga máxima</p>
              </div>
              {firstSession && lastSession && sessions.length > 1 ? (
                <div className="delta">
                  {lastSession.maxWeight >= firstSession.maxWeight ? "+" : ""}
                  {fmtKg(lastSession.maxWeight - firstSession.maxWeight)} kg
                  <small>desde o primeiro registro</small>
                </div>
              ) : null}
            </div>
            <LineChart
              unit="kg"
              points={sessions.map((s) => ({
                label: s.date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
                value: s.maxWeight,
              }))}
            />
            <div className="rowline">
              <span className="l">1RM estimado (melhor série)</span>
              <span className="r">
                {bestOverall
                  ? `${fmtKg(Math.round(epley1rm(bestOverall.best.weight_kg ?? 0, bestOverall.best.reps ?? 1) * 10) / 10)} kg`
                  : "—"}
              </span>
            </div>
            <div className="rowline">
              <span className="l">Volume na última sessão</span>
              <span className="r">{lastSession ? `${fmtInt(lastSession.volume)} kg` : "—"}</span>
            </div>
            <div className="rowline">
              <span className="l">Melhor série</span>
              <span className="r">
                {bestOverall
                  ? `${fmtKg(bestOverall.best.weight_kg)} kg × ${bestOverall.best.reps}`
                  : "—"}
              </span>
            </div>
          </div>
        </>
      )}

      <div className="section last-grid">
        <div>
          <div className="section-head">
            <h2>Recordes pessoais</h2>
          </div>
          <div className="panel">
            {prs.length ? (
              prs.map((pr) => (
                <div className="pr" key={pr.exerciseId}>
                  <span className="ico">
                    <Trophy />
                  </span>
                  <span className="nm">
                    {pr.name}
                    <small>
                      {new Date(pr.date).toLocaleDateString("pt-BR", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </small>
                  </span>
                  <b>
                    {fmtKg(pr.weight)} <em>kg × {pr.reps}</em>
                  </b>
                </div>
              ))
            ) : (
              <p className="sub">Nenhum recorde ainda — registre séries com carga pra começar.</p>
            )}
          </div>

          <div className="section-head" style={{ marginTop: 26 }}>
            <h2>Histórico recente</h2>
          </div>
          <div className="panel">
            {data.workouts.length ? (
              data.workouts.slice(0, 8).map((w) => {
                const sets = data.sets.filter((s) => s.workout_id === w.id && s.completed);
                const volume = sets.reduce((acc, s) => acc + setVolume(s), 0);
                return (
                  <div className="history-row" key={w.id}>
                    <span className="l">
                      <b>{w.name}</b>
                      <small>
                        {new Date(w.started_at).toLocaleDateString("pt-BR", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </small>
                    </span>
                    <span className="r">
                      {sets.length} séries
                      <br />
                      {fmtInt(volume)} kg
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="sub">Nenhum treino finalizado ainda.</p>
            )}
          </div>
        </div>

        <div>
          <div className="section-head">
            <h2 style={{ textTransform: "capitalize" }}>
              {now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
            </h2>
            <span className="hint">
              {trainedDays.size} {trainedDays.size === 1 ? "dia treinado" : "dias treinados"}
            </span>
          </div>
          <div className="panel">
            <div className="cal">
              {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
                <span key={d} className="dow">
                  {d}
                </span>
              ))}
              {Array.from({ length: firstDow }, (_, i) => (
                <span key={`blank-${i}`} className="blank" />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
                <span
                  key={day}
                  className={`${trainedDays.has(day) ? "trained" : ""}${day === now.getDate() ? " today" : ""}`}
                >
                  {day}
                </span>
              ))}
            </div>
          </div>

          <div className="section-head" style={{ marginTop: 26 }}>
            <h2>Peso corporal</h2>
            {currentWeight ? <span className="hint">atual: {fmtKg(currentWeight)} kg</span> : null}
          </div>
          <div className="panel">
            {weightPoints.length >= 2 ? (
              <LineChart points={weightPoints} unit="kg" />
            ) : (
              <p className="sub">
                {currentWeight
                  ? `Último registro: ${fmtKg(currentWeight)} kg. Registre de novo outro dia pra ver a linha.`
                  : "Registre seu peso de hoje pra acompanhar a evolução."}
              </p>
            )}
            <div className="weight-form">
              <input
                className="field"
                inputMode="decimal"
                aria-label="Seu peso hoje em kg"
                placeholder="Peso de hoje (kg) ex.: 82,4"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void saveWeight();
                }}
              />
              <button type="button" className="btn btn-lime" onClick={saveWeight} disabled={weightSaving}>
                {weightSaving ? "Salvando…" : "Registrar"}
              </button>
            </div>
            {weightError ? (
              <div className="form-error" role="alert">
                {weightError}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
