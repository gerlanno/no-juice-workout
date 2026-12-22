import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ChartLine,
  ClipboardList,
  House,
  Info,
  LibraryBig,
  Lock,
  LogOut,
  Mail,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";
import {
  fetchMeasurements,
  fetchPreviousSets,
  fetchRoutineExercises,
  fetchRoutines,
  fetchSetsForWorkouts,
  fetchWorkouts,
  getSession,
  setOnSessionLost,
  setSession,
  type Routine,
  type Session,
} from "./fit";
import {
  targetLabel,
  type ActiveExercise,
  type ActiveWorkout,
  type DataBundle,
} from "./shared";
import {
  HomeScreen,
  LibraryScreen,
  ProgressScreen,
  RoutinesScreen,
  type Screen,
} from "./screens";
import { RestTimer, WorkoutScreen } from "./workout";
import { logoNojuice } from "./assets/logo";
import { appIcon } from "./assets/app-icon";
import { AboutModal, CreditFooter } from "./credits";

const FIELDS = actionFields<typeof Actions>();
const ACTIVE_KEY = "app-treino-supabase-active";

function loadActive(): ActiveWorkout | null {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveWorkout;
    return parsed && Array.isArray(parsed.exercises) ? parsed : null;
  } catch {
    return null;
  }
}

const NAV: { id: Screen; label: string; icon: typeof House }[] = [
  { id: "home", label: "Hoje", icon: House },
  { id: "routines", label: "Rotinas", icon: ClipboardList },
  { id: "library", label: "Biblioteca", icon: LibraryBig },
  { id: "progress", label: "Progresso", icon: ChartLine },
];

export function App() {
  const [session, setSessionState] = useState<Session | null>(() => getSession());
  const [screen, setScreen] = useState<Screen>("home");
  const [data, setData] = useState<DataBundle | null>(null);
  const [loadError, setLoadError] = useState("");
  const [active, setActiveState] = useState<ActiveWorkout | null>(() => loadActive());
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [notice, setNotice] = useState("");
  const [aboutOpen, setAboutOpen] = useState(false);
  const restTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setActive = useCallback((next: ActiveWorkout | null) => {
    setActiveState(next);
    try {
      if (next) localStorage.setItem(ACTIVE_KEY, JSON.stringify(next));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* sem armazenamento: treino vive em memória */
    }
  }, []);

  useEffect(() => {
    setOnSessionLost(() => {
      setSessionState(null);
      setData(null);
      setNotice("Sua sessão expirou. Entre de novo pra continuar.");
    });
  }, []);

  const reload = useCallback(async () => {
    const [routines, routineExercises, workouts, measurements] = await Promise.all([
      fetchRoutines(),
      fetchRoutineExercises(),
      fetchWorkouts(),
      fetchMeasurements(),
    ]);
    const sets = await fetchSetsForWorkouts(workouts.map((w) => w.id));
    setData({ routines, routineExercises, workouts, sets, measurements });
    setLoadError("");
  }, []);

  useEffect(() => {
    if (!session) return;
    let alive = true;
    reload().catch((e: unknown) => {
      if (alive) {
        setLoadError(
          e instanceof Error ? e.message : "Falha ao carregar seus dados. Tente de novo.",
        );
      }
    });
    return () => {
      alive = false;
    };
  }, [session, reload]);

  const startRest = useCallback((seconds: number) => {
    if (restTimeout.current) clearTimeout(restTimeout.current);
    setRest({ endsAt: Date.now() + seconds * 1000, total: seconds });
    restTimeout.current = setTimeout(() => {
      setRest(null);
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        /* vibração indisponível */
      }
    }, seconds * 1000);
  }, []);

  const skipRest = useCallback(() => {
    if (restTimeout.current) clearTimeout(restTimeout.current);
    setRest(null);
  }, []);

  const plusRest = useCallback(() => {
    setRest((prev) => {
      if (!prev) return prev;
      const next = { endsAt: prev.endsAt + 15_000, total: prev.total + 15 };
      if (restTimeout.current) clearTimeout(restTimeout.current);
      restTimeout.current = setTimeout(
        () => {
          setRest(null);
          try {
            navigator.vibrate?.([200, 100, 200]);
          } catch {
            /* vibração indisponível */
          }
        },
        Math.max(0, next.endsAt - Date.now()),
      );
      return next;
    });
  }, []);

  const startRoutine = useCallback(
    async (routine: Routine) => {
      if (!data) return;
      if (active) {
        setNotice("Você já tem um treino aberto. Continue ou descarte ele antes de começar outro.");
        setScreen("workout");
        return;
      }
      const items = data.routineExercises.filter(
        (re) => re.routine_id === routine.id && re.exercise,
      );
      let previous = new Map<string, { weight_kg: number | null; reps: number | null }[]>();
      try {
        previous = await fetchPreviousSets(items.map((i) => i.exercise_id));
      } catch {
        previous = new Map();
      }
      const exercises: ActiveExercise[] = items.map((re) => {
        const prev = previous.get(re.exercise_id) ?? [];
        return {
          exercise: re.exercise as NonNullable<typeof re.exercise>,
          restSeconds: re.rest_seconds,
          targetLabel: targetLabel(re),
          previous: prev,
          sets: Array.from({ length: Math.max(1, re.target_sets) }, (_, i) => ({
            weight: prev[i]?.weight_kg
              ? String(prev[i]?.weight_kg).replace(".", ",")
              : "",
            reps: prev[i]?.reps ? String(prev[i]?.reps) : "",
            done: false,
          })),
        };
      });
      setActive({
        name: routine.name,
        routineId: routine.id,
        startedAt: Date.now(),
        exercises,
      });
      setScreen("workout");
    },
    [active, data, setActive],
  );

  const startFree = useCallback(() => {
    if (active) {
      setNotice("Você já tem um treino aberto. Continue ou descarte ele antes de começar outro.");
      setScreen("workout");
      return;
    }
    setActive({
      name: "Treino livre",
      routineId: null,
      startedAt: Date.now(),
      exercises: [],
    });
    setScreen("workout");
  }, [active, setActive]);

  const logout = useCallback(async () => {
    const current = getSession();
    setSession(null);
    setSessionState(null);
    setData(null);
    setScreen("home");
    if (current) {
      try {
        await api.sbLogout({ access_token: current.access_token });
      } catch {
        /* sessão local já apagada */
      }
    }
  }, []);

  if (!session) {
    return (
      <>
        <LoginScreen
          notice={notice}
          onAbout={() => setAboutOpen(true)}
          onLogin={(s) => {
            setSession(s);
            setSessionState(s);
            setNotice("");
          }}
        />
        {aboutOpen ? <AboutModal onClose={() => setAboutOpen(false)} /> : null}
      </>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="topbar pt-safe">
        <div className="topbar-in">
          <div className="brand">
            <img className="mark-img" src={appIcon} alt="" draggable={false} />
            NOJUICE <span>Workout</span>
          </div>
          <nav className="topnav" aria-label="Navegação principal">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={screen === item.id ? "active" : ""}
                onClick={() => setScreen(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="sp" />
          <div className="user-chip">
            <span className="email">{session.email}</span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Sobre o NOJUICE Workout"
              onClick={() => setAboutOpen(true)}
            >
              <Info />
            </button>
            <button type="button" className="icon-btn" aria-label="Sair da conta" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        {notice ? (
          <div className="form-ok" role="status" style={{ marginTop: 18 }}>
            {notice}{" "}
            <button
              type="button"
              onClick={() => setNotice("")}
              style={{ fontWeight: 700, textDecoration: "underline" }}
            >
              Entendi
            </button>
          </div>
        ) : null}

        {loadError && !data ? (
          <div className="empty-state" style={{ marginTop: 40 }}>
            <h2>Não consegui carregar seus dados</h2>
            <p>{loadError}</p>
            <button
              type="button"
              className="btn btn-lime"
              onClick={() => {
                setLoadError("");
                reload().catch((e: unknown) =>
                  setLoadError(
                    e instanceof Error ? e.message : "Falha ao carregar seus dados.",
                  ),
                );
              }}
            >
              Tentar de novo
            </button>
          </div>
        ) : !data ? (
          <p className="loading">Carregando seus treinos…</p>
        ) : screen === "workout" && active ? (
          <WorkoutScreen
            active={active}
            setActive={setActive}
            onExit={() => setScreen("home")}
            onFinished={reload}
            startRest={startRest}
          />
        ) : screen === "routines" ? (
          <RoutinesScreen data={data} reload={reload} onStartRoutine={startRoutine} />
        ) : screen === "library" ? (
          <LibraryScreen />
        ) : screen === "progress" ? (
          <ProgressScreen data={data} reload={reload} />
        ) : (
          <HomeScreen
            data={data}
            hasActive={Boolean(active)}
            onResume={() => setScreen("workout")}
            onStartRoutine={startRoutine}
            onStartFree={startFree}
            onGo={setScreen}
          />
        )}

        <footer className="app-footer">
          <CreditFooter onAbout={() => setAboutOpen(true)} />
          <div className="footer-note">
            <span>
              Dados de exercícios:{" "}
              <a href="https://movekit.com" target="_blank" rel="noopener noreferrer">
                MoveKit
              </a>{" "}
              (CC BY 4.0)
            </span>
            <span>Seus treinos ficam salvos na sua conta</span>
          </div>
        </footer>
      </main>

      <nav className="bottomnav pb-safe" aria-label="Navegação principal">
        <div className="bottomnav-in">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={screen === item.id ? "active" : ""}
                onClick={() => setScreen(item.id)}
                aria-current={screen === item.id ? "page" : undefined}
              >
                <Icon />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <RestTimer rest={rest} onSkip={skipRest} onPlus={plusRest} />
      {aboutOpen ? <AboutModal onClose={() => setAboutOpen(false)} /> : null}
    </div>
  );
}

function LoginScreen({
  notice,
  onLogin,
  onAbout,
}: {
  notice: string;
  onLogin: (session: Session) => void;
  onAbout: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Informe seu e-mail e sua senha pra entrar.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await api.sbLogin({ email: email.trim(), password });
      if (res.ok && res.session) {
        onLogin(res.session);
      } else {
        setError(res.error ?? "Não consegui entrar. Confira e tente de novo.");
      }
    } catch {
      setError("Sem conexão com o servidor. Confira a internet e tente de novo.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-wrap min-h-dvh-safe pb-safe">
      <img
        className="login-logo"
        src={logoNojuice}
        alt="NOJUICE Workout"
        draggable={false}
      />
      <form className="login-card" onSubmit={submit}>
        <h1>Seu treino, registrado</h1>
        <p className="sub">
          Entre com a mesma conta dos seus outros apps pra ver suas rotinas, séries e
          progresso.
        </p>
        {notice ? (
          <div className="form-error" role="status">
            {notice}
          </div>
        ) : null}
        <label className="field-label" htmlFor="login-email">
          E-mail
        </label>
        <div className="field-wrap">
          <Mail className="field-icon" aria-hidden="true" />
          <input
            {...FIELDS.sbLogin.email}
            id="login-email"
            type="email"
            className="field"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <label className="field-label" htmlFor="login-senha">
          Senha
        </label>
        <div className="field-wrap">
          <Lock className="field-icon" aria-hidden="true" />
          <input
            {...FIELDS.sbLogin.password}
            id="login-senha"
            type="password"
            className="field"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error ? (
          <div className="form-error" role="alert">
            {error}
          </div>
        ) : null}
        <button
          type="submit"
          className="btn btn-login btn-block"
          style={{ marginTop: 18 }}
          disabled={submitting}
        >
          {submitting ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <CreditFooter onAbout={onAbout} />
    </main>
  );
}
