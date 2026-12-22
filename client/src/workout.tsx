import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  Play,
  Plus,
  Timer,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import {
  fetchPreviousSets,
  fmtClock,
  fmtElapsed,
  fmtInt,
  fmtKg,
  getSession,
  muscleLabel,
  parseNum,
  sb,
  userIdFromToken,
  type Workout,
} from "./fit";
import {
  ExercisePicker,
  ExerciseThumb,
  Sheet,
  SheetHead,
  prevLabel,
  type ActiveExercise,
  type ActiveWorkout,
} from "./shared";

export function WorkoutScreen({
  active,
  setActive,
  onExit,
  onFinished,
  startRest,
}: {
  active: ActiveWorkout;
  setActive: (next: ActiveWorkout | null) => void;
  onExit: () => void;
  onFinished: () => Promise<void>;
  startRest: (seconds: number) => void;
}) {
  const [now, setNow] = useState(Date.now());
  const [picking, setPicking] = useState(false);
  const [videoOpen, setVideoOpen] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmFinishEmpty, setConfirmFinishEmpty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<{
    durationMin: number;
    sets: number;
    volume: number;
    exercises: number;
  } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const elapsed = Math.floor((now - active.startedAt) / 1000);
  const totalSets = active.exercises.reduce((acc, e) => acc + e.sets.length, 0);
  const doneSets = active.exercises.reduce(
    (acc, e) => acc + e.sets.filter((s) => s.done).length,
    0,
  );
  const volume = active.exercises.reduce(
    (acc, e) =>
      acc +
      e.sets.reduce((a, s) => {
        const w = parseNum(s.weight);
        const r = parseNum(s.reps);
        return s.done && w && r ? a + w * r : a;
      }, 0),
    0,
  );

  const patchExercise = (index: number, next: ActiveExercise) => {
    setActive({
      ...active,
      exercises: active.exercises.map((e, i) => (i === index ? next : e)),
    });
  };

  const toggleSet = (exIndex: number, setIndex: number) => {
    const ex = active.exercises[exIndex];
    if (!ex) return;
    const set = ex.sets[setIndex];
    if (!set) return;
    const done = !set.done;
    patchExercise(exIndex, {
      ...ex,
      sets: ex.sets.map((s, i) => (i === setIndex ? { ...s, done } : s)),
    });
    if (done && ex.restSeconds > 0) startRest(ex.restSeconds);
  };

  const finish = async () => {
    if (doneSets === 0 && !confirmFinishEmpty) {
      setConfirmFinishEmpty(true);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const ownerId = userIdFromToken(getSession()?.access_token ?? "");
      const finishedAt = new Date();
      const created = await sb<Workout[]>(
        "POST",
        "rest/v1/fit_workouts",
        {
          owner_id: ownerId,
          routine_id: active.routineId,
          name: active.name,
          started_at: new Date(active.startedAt).toISOString(),
          finished_at: finishedAt.toISOString(),
        },
        "return=representation",
      );
      const workout = created[0];
      if (!workout) throw new Error("Não consegui salvar o treino. Tente de novo.");
      const rows = active.exercises.flatMap((ex, position) =>
        ex.sets.map((s, i) => ({
          workout_id: workout.id,
          exercise_id: ex.exercise.id,
          position,
          set_number: i + 1,
          set_type: "normal",
          weight_kg: parseNum(s.weight),
          reps: parseNum(s.reps) ? Math.round(parseNum(s.reps) as number) : null,
          completed: s.done,
          completed_at: s.done ? finishedAt.toISOString() : null,
        })),
      );
      if (rows.length) await sb("POST", "rest/v1/fit_workout_sets", rows);
      setSummary({
        durationMin: Math.max(1, Math.round(elapsed / 60)),
        sets: doneSets,
        volume,
        exercises: active.exercises.length,
      });
      await onFinished();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao salvar o treino.");
    } finally {
      setSaving(false);
    }
  };

  if (summary) {
    return (
      <section className="screen">
        <div className="panel center" style={{ maxWidth: 560, margin: "40px auto 0", padding: 32 }}>
          <div className="trophy">
            <Trophy />
          </div>
          <h1 style={{ fontSize: 36 }}>Treino salvo</h1>
          <p className="sub">{active.name} registrado no seu histórico.</p>
          <div className="summary-stats">
            <div>
              <b>{summary.durationMin}</b>
              <small>minutos</small>
            </div>
            <div>
              <b>{summary.sets}</b>
              <small>séries feitas</small>
            </div>
            <div>
              <b>{fmtInt(summary.volume)}</b>
              <small>kg de volume</small>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-lime btn-block"
            style={{ marginTop: 22 }}
            onClick={() => {
              setActive(null);
              onExit();
            }}
          >
            <Check />
            Voltar pra hoje
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="screen" id="screen-workout">
      <div className="workout-bar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Voltar sem finalizar"
          onClick={onExit}
        >
          <ChevronLeft />
        </button>
        <div className="t">
          <b>{active.name}</b>
          <small>
            {doneSets} de {totalSets} séries · {fmtInt(volume)} kg
          </small>
        </div>
        <div className="elapsed" aria-label={`Tempo de treino ${fmtElapsed(elapsed)}`}>
          {fmtElapsed(elapsed)}
        </div>
        <button type="button" className="btn-finish" onClick={finish} disabled={saving}>
          {saving ? "Salvando…" : "Finalizar"}
        </button>
      </div>

      <div className="progress-line" aria-hidden="true">
        <i style={{ width: totalSets ? `${(doneSets / totalSets) * 100}%` : "0%" }} />
      </div>
      <p className="progress-txt">
        {totalSets === 0
          ? "Adicione o primeiro exercício pra começar."
          : doneSets === totalSets
            ? "Todas as séries concluídas. Pode finalizar."
            : `Faltam ${totalSets - doneSets} ${totalSets - doneSets === 1 ? "série" : "séries"}.`}
      </p>

      {active.exercises.map((ex, exIndex) => (
        <div className="ex-block" key={`${ex.exercise.id}-${exIndex}`}>
          <div className="ex-head">
            <ExerciseThumb exercise={ex.exercise} />
            <div className="t">
              <b>{ex.exercise.name}</b>
              <small>
                {muscleLabel(ex.exercise.muscle_primary)} · alvo {ex.targetLabel} · descanso{" "}
                {fmtClock(ex.restSeconds)}
              </small>
            </div>
            {ex.exercise.video_url ? (
              <button
                type="button"
                className="icon-btn"
                aria-label={`${videoOpen === ex.exercise.id ? "Esconder" : "Ver"} vídeo de ${ex.exercise.name}`}
                onClick={() =>
                  setVideoOpen(videoOpen === ex.exercise.id ? null : ex.exercise.id)
                }
              >
                {videoOpen === ex.exercise.id ? <X /> : <Play />}
              </button>
            ) : null}
            <button
              type="button"
              className="icon-btn"
              aria-label={`Remover ${ex.exercise.name} do treino`}
              onClick={() =>
                setActive({
                  ...active,
                  exercises: active.exercises.filter((_, i) => i !== exIndex),
                })
              }
            >
              <Trash2 />
            </button>
          </div>

          {videoOpen === ex.exercise.id && ex.exercise.video_url ? (
            <div className="ex-video open">
              <video
                src={ex.exercise.video_url}
                poster={ex.exercise.image_url ?? undefined}
                autoPlay
                muted
                loop
                playsInline
                controls
                aria-label={`Vídeo de execução: ${ex.exercise.name}`}
              />
            </div>
          ) : null}

          <table className="set-table">
            <thead>
              <tr>
                <th>Série</th>
                <th>Anterior</th>
                <th>kg</th>
                <th>Reps</th>
                <th>Feita</th>
              </tr>
            </thead>
            <tbody>
              {ex.sets.map((set, setIndex) => (
                <tr key={setIndex} className={set.done ? "set-done" : ""}>
                  <td className="set-n">{setIndex + 1}</td>
                  <td className="prev">{prevLabel(ex.previous[setIndex])}</td>
                  <td>
                    <input
                      inputMode="decimal"
                      aria-label={`Carga em kg da série ${setIndex + 1} de ${ex.exercise.name}`}
                      placeholder={
                        ex.previous[setIndex]?.weight_kg
                          ? fmtKg(ex.previous[setIndex]?.weight_kg)
                          : "—"
                      }
                      value={set.weight}
                      onChange={(e) =>
                        patchExercise(exIndex, {
                          ...ex,
                          sets: ex.sets.map((s, i) =>
                            i === setIndex ? { ...s, weight: e.target.value } : s,
                          ),
                        })
                      }
                    />
                  </td>
                  <td>
                    <input
                      inputMode="numeric"
                      aria-label={`Repetições da série ${setIndex + 1} de ${ex.exercise.name}`}
                      placeholder={
                        ex.previous[setIndex]?.reps
                          ? String(ex.previous[setIndex]?.reps)
                          : "—"
                      }
                      value={set.reps}
                      onChange={(e) =>
                        patchExercise(exIndex, {
                          ...ex,
                          sets: ex.sets.map((s, i) =>
                            i === setIndex ? { ...s, reps: e.target.value } : s,
                          ),
                        })
                      }
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="check-btn"
                      aria-label={`${set.done ? "Desmarcar" : "Concluir"} série ${setIndex + 1} de ${ex.exercise.name}`}
                      aria-pressed={set.done}
                      onClick={() => toggleSet(exIndex, setIndex)}
                    >
                      <Check />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <button
            type="button"
            className="add-set"
            onClick={() => {
              const last = ex.sets[ex.sets.length - 1];
              patchExercise(exIndex, {
                ...ex,
                sets: [
                  ...ex.sets,
                  { weight: last?.weight ?? "", reps: last?.reps ?? "", done: false },
                ],
              });
            }}
          >
            <Plus />
            Adicionar série
          </button>
        </div>
      ))}

      {error ? (
        <div className="form-error" role="alert">
          {error}
        </div>
      ) : null}

      {confirmFinishEmpty ? (
        <div className="confirm-box">
          <p>
            Nenhuma série foi marcada como concluída. Finalizar assim mesmo? O treino entra
            no histórico sem volume.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-lime btn-sm" onClick={finish} disabled={saving}>
              Finalizar assim mesmo
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmFinishEmpty(false)}
            >
              Continuar treinando
            </button>
          </div>
        </div>
      ) : null}

      <div className="workout-actions">
        <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>
          <Plus />
          Adicionar exercício
        </button>
        <button type="button" className="btn btn-lime" onClick={finish} disabled={saving}>
          <Check />
          {saving ? "Salvando…" : "Finalizar treino"}
        </button>
      </div>

      {confirmDiscard ? (
        <div className="confirm-box">
          <p>Descartar este treino? Nada do que você marcou aqui será salvo.</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                setActive(null);
                onExit();
              }}
            >
              <Trash2 />
              Descartar treino
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmDiscard(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-danger btn-block"
          style={{ marginTop: 14 }}
          onClick={() => setConfirmDiscard(true)}
        >
          <Trash2 />
          Descartar treino
        </button>
      )}

      {picking ? (
        <ExercisePicker
          title="Adicionar ao treino"
          excludeIds={new Set(active.exercises.map((e) => e.exercise.id))}
          onClose={() => setPicking(false)}
          onPick={(ex) => {
            setPicking(false);
            void (async () => {
              let previous: ActiveExercise["previous"] = [];
              try {
                const map = await fetchPreviousSets([ex.id]);
                previous = map.get(ex.id) ?? [];
              } catch {
                previous = [];
              }
              const first = previous[0];
              setActive({
                ...active,
                exercises: [
                  ...active.exercises,
                  {
                    exercise: ex,
                    restSeconds: 90,
                    targetLabel: "livre",
                    previous,
                    sets: Array.from({ length: 3 }, (_, i) => ({
                      weight: previous[i]?.weight_kg
                        ? String(previous[i]?.weight_kg).replace(".", ",")
                        : first?.weight_kg
                          ? String(first.weight_kg).replace(".", ",")
                          : "",
                      reps: previous[i]?.reps ? String(previous[i]?.reps) : "",
                      done: false,
                    })),
                  },
                ],
              });
            })();
          }}
        />
      ) : null}
    </section>
  );
}

export function RestTimer({
  rest,
  onSkip,
  onPlus,
}: {
  rest: { endsAt: number; total: number } | null;
  onSkip: () => void;
  onPlus: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);
  if (!rest) return null;
  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const pct = rest.total > 0 ? Math.min(100, (remaining / rest.total) * 100) : 0;
  return (
    <div className="rest show bottom-safe-offset-24" role="timer" aria-label="Timer de descanso">
      <Timer />
      <div>
        <div className="lbl">Descanso</div>
        <div className="timer-big">{fmtClock(remaining)}</div>
      </div>
      <div className="sp" />
      <button type="button" onClick={onPlus} aria-label="Adicionar 15 segundos ao descanso">
        +15s
      </button>
      <button type="button" onClick={onSkip} aria-label="Pular descanso">
        Pular
      </button>
      <div className="bar">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function DiscardSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet onClose={onClose} label="Treino em andamento">
      <SheetHead title="Treino em andamento" onClose={onClose} />
      <p className="desc">
        Você já tem um treino aberto. Finalize ou descarte ele antes de começar outro.
      </p>
    </Sheet>
  );
}
