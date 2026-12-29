"use client";

import { Delete, Settings, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { modalConfirm } from "@/components/ui/modal/modal";
import {
  CHECK_TYPE_LABELS,
  DEFAULT_TIMEZONE,
  formatDateTimeIn,
  formatTimeIn,
  safeZone,
  type CheckStatus,
  type ICheckerSelf,
  type ICheckResult,
} from "@/lib/adminEmployees/attendance";
import { timezoneLabel } from "@/lib/adminEmployees/interface";
import { activationSchema, normalizeActivationCode } from "@/schemas/attendance.schema";
import type { ICheckerNoticeSlide } from "@/lib/adminEmployees/checkerNotices";
import { activateChecker, clearToken, fetchCheckerNotices, fetchCheckerSelf, isRetryable, readToken, saveToken, sendCheck } from "./checkerApi";
import NoticeCarousel from "./NoticeCarousel";
import { addLog, clearQueue, enqueueCheck, queuedChecks, readLog, removeQueued, type LogEntry } from "./offlineQueue";

const SELF_KEY = "gia-checker-self";
const REVOKED = "Este checador se desactivó: captura un código nuevo";
const OFFLINE_SAVED = "Checada guardada sin conexión: se enviará al volver el internet";
// Contraseña de checador: 4 a 8 dígitos. El NIP de quien no tiene (6) también cabe
const PASSWORD_MIN = 4;
const PASSWORD_MAX = 8;
const NUMBER_MAX = 9;
const RESULT_MS = 4000;
const IDLE_MS = 20000;
const ME_EVERY_MS = 10 * 60000;
const FLUSH_EVERY_MS = 60000;
const NOTICES_KEY = "gia-checker-notices";
const NOTICES_EVERY_MS = 15 * 60000;
// setTimeout no acepta más de ~24 días: más allá basta el refresco cada 15 min
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

type StoredNotices = { slides: ICheckerNoticeSlide[]; nextChangeAt: string | null };

type Screen = "number" | "password" | "result" | "settings";
type Tone = "success" | "error" | "warning" | "neutral";
type Result = { tone: Tone; title: string; type?: string; time?: string; message: string };

const TONE_SCREEN: Record<Tone, string> = {
  success: "bg-success text-success-content",
  error: "bg-error text-error-content",
  warning: "bg-warning text-warning-content",
  neutral: "bg-neutral text-neutral-content",
};

// Verde bono o a tiempo, rojo tarde, ámbar antes, gris sin clasificar o fuera de turno
const toneOf = (status: CheckStatus): Tone =>
  status === "bonus" || status === "onTime" ? "success" : status === "late" ? "error" : status === "early" ? "warning" : "neutral";

// Datos del checador guardados para mostrarlos aunque la tablet arranque sin internet
function readSelf(): ICheckerSelf | null {
  try {
    return JSON.parse(window.localStorage.getItem(SELF_KEY) ?? "null");
  } catch {
    return null;
  }
}

// Últimos avisos recibidos, para mostrarlos sin conexión. Si ya llegó su nextChangeAt no se sabe cuáles siguen
// vigentes (el slide no trae su fin): se descartan
function readNotices(): StoredNotices {
  try {
    const stored = JSON.parse(window.localStorage.getItem(NOTICES_KEY) ?? "null") as StoredNotices | null;
    if (!stored || !Array.isArray(stored.slides)) return { slides: [], nextChangeAt: null };
    if (stored.nextChangeAt && new Date(stored.nextChangeAt).getTime() <= Date.now()) return { slides: [], nextChangeAt: null };
    return stored;
  } catch {
    return { slides: [], nextChangeAt: null };
  }
}

/** Reloj grande en la zona de la empresa, corregido con la hora del servidor. */
function Clock({ timeZone, offset }: { timeZone: string; offset: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const date = new Date(now + offset);
  const time = new Intl.DateTimeFormat("es-MX", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(date);
  const day = new Intl.DateTimeFormat("es-MX", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(date);
  return (
    <div className="text-center">
      <p className="text-6xl font-bold tabular-nums sm:text-7xl">{time}</p>
      <p className="text-base-content/70 text-lg first-letter:uppercase">{day}</p>
    </div>
  );
}

function Keypad({ onDigit, onDelete }: { onDigit: (digit: string) => void; onDelete: () => void }) {
  const key = "btn btn-lg h-20 text-3xl font-semibold";
  return (
    <div className="grid w-full grid-cols-3 gap-3">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
        <button key={digit} type="button" className={key} onClick={() => onDigit(digit)}>
          {digit}
        </button>
      ))}
      <button type="button" className={`${key} text-xl`} onClick={onDelete} aria-label="Borrar">
        <Delete className="size-7" />
        Borrar
      </button>
      <button type="button" className={key} onClick={() => onDigit("0")}>
        0
      </button>
      <span />
    </div>
  );
}

/** Sin token: captura el código de activación que da el admin al dar de alta el checador. */
function ActivationScreen({ apiUrl, tenant, notice, onActivated }: { apiUrl: string; tenant: string; notice: string | null; onActivated: (token: string, self: ICheckerSelf) => void }) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = activationSchema.safeParse({ code, label });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Revisa los datos");
    setBusy(true);
    setError(null);
    const res = await activateChecker(apiUrl, { tenant, code: normalizeActivationCode(parsed.data.code), label: parsed.data.label || null });
    setBusy(false);
    if (!res.ok) return setError(res.status === 0 ? "Sin conexión: revisa el internet de la tablet" : res.message);
    onActivated(res.data.token, res.data.checker);
  };

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-center text-3xl font-bold">Activar checador</h1>
      {notice && <div role="alert" className="alert alert-warning">{notice}</div>}
      <label className="flex flex-col gap-1">
        <span className="font-medium">Código de activación</span>
        <input
          className="input input-lg w-full text-center font-mono text-2xl tracking-widest uppercase"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="XXXX-XXXX"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={20}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Nombre de esta tablet (opcional)</span>
        <input className="input input-lg w-full" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="ej. iPad recepción" maxLength={80} />
      </label>
      {error && <div role="alert" className="alert alert-error">{error}</div>}
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
        {busy ? <span className="loading loading-spinner" /> : "Activar"}
      </button>
    </form>
  );
}

function SettingsScreen({ self, log, onBack, onDeactivate }: { self: ICheckerSelf | null; log: LogEntry[]; onBack: () => void; onDeactivate: () => void }) {
  const timeZone = self?.timezone ?? DEFAULT_TIMEZONE;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">Ajustes de la tablet</h1>
      <dl className="bg-base-200 rounded-box grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 p-4">
        <dt className="font-medium">Empresa</dt>
        <dd>{self?.company.nameCompany ?? "—"}</dd>
        <dt className="font-medium">Checador</dt>
        <dd>{self?.name ?? "—"}</dd>
        <dt className="font-medium">Sucursal</dt>
        <dd>{self?.branch?.name ?? "—"}</dd>
        <dt className="font-medium">Zona horaria</dt>
        <dd>{self?.timezone ? timezoneLabel(self.timezone) : "—"}</dd>
      </dl>
      <section>
        <h2 className="mb-2 font-semibold">Checadas sin conexión que no se pudieron registrar</h2>
        {!log.length ? (
          <p className="text-base-content/60 text-sm">Ninguna.</p>
        ) : (
          <ul className="divide-base-300 max-h-72 divide-y overflow-y-auto text-sm">
            {log.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="py-2">
                <p className="font-medium">
                  Empleado #{entry.employeeNumber} · checó {formatDateTimeIn(entry.capturedAt, timeZone)}
                </p>
                <p>{entry.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" className="btn btn-lg" onClick={onBack}>
          Volver
        </button>
        <button type="button" className="btn btn-error btn-lg" onClick={onDeactivate}>
          Desactivar esta tablet
        </button>
      </div>
    </div>
  );
}

/**
 * Pantalla del checador (tablet): activación con código, teclado de número + contraseña y cola sin conexión. Solo se monta
 * en el navegador (lee localStorage e IndexedDB).
 */
export default function CheckerApp({ apiUrl, tenant }: { apiUrl: string; tenant: string }) {
  const [token, setToken] = useState<string | null>(() => readToken());
  const [self, setSelf] = useState<ICheckerSelf | null>(() => readSelf());
  const [notice, setNotice] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [screen, setScreen] = useState<Screen>("number");
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(0);
  const [log, setLog] = useState<LogEntry[]>(() => readLog());
  const [notices, setNotices] = useState<StoredNotices>(() => readNotices());
  const flushing = useRef(false);
  const timeZone = safeZone(self?.timezone ?? DEFAULT_TIMEZONE);

  const reset = useCallback(() => {
    setScreen("number");
    setEmployeeNumber("");
    setPassword("");
    setError(null);
    setResult(null);
  }, []);

  // Token revocado (otro código, checador archivado): vuelve a la activación. La cola se conserva para enviarla
  // cuando se active de nuevo
  const revoke = useCallback((message: string) => {
    clearToken();
    setToken(null);
    setNotice(message);
    reset();
  }, [reset]);

  const countQueue = useCallback(async () => {
    try {
      setQueued((await queuedChecks()).length);
    } catch {
      setQueued(0);
    }
  }, []);

  const loadSelf = useCallback(async (current: string) => {
    const res = await fetchCheckerSelf(apiUrl, current);
    if (res.ok) {
      setSelf(res.data);
      window.localStorage.setItem(SELF_KEY, JSON.stringify(res.data));
      setOffset(new Date(res.data.serverTime).getTime() - Date.now());
      setBanner(null);
      return true;
    }
    if (res.status === 401) {
      revoke(REVOKED);
      return false;
    }
    // Empresa suspendida o sin el módulo: se avisa arriba
    if (res.status === 403) setBanner(res.message);
    return true;
  }, [apiUrl, revoke]);

  // Manda la cola en orden, una por una. Se detiene en el primer error de red o del servidor,
  // salvo un 503: puede ser de un solo empleado (no se pudo leer su contraseña), así que esa se queda y siguen las demás
  const flush = useCallback(async () => {
    const current = readToken();
    if (!current || flushing.current) return;
    flushing.current = true;
    try {
      for (const item of await queuedChecks()) {
        const res = await sendCheck(apiUrl, current, {
          employeeNumber: item.employeeNumber,
          password: item.password ?? item.nip ?? "",
          capturedAt: item.capturedAt,
        });
        if (res.ok) {
          await removeQueued(item.id!);
          continue;
        }
        if (res.status === 503) continue;
        if (isRetryable(res)) break;
        // Un 401 también puede ser el token revocado: entonces la cola se queda para después de activar
        if (res.status === 401 && !(await loadSelf(current))) break;
        if (res.status === 400 || res.status === 401 || res.status === 429) {
          await removeQueued(item.id!);
          addLog({ at: new Date().toISOString(), employeeNumber: item.employeeNumber, capturedAt: item.capturedAt, message: res.message });
          setLog(readLog());
          continue;
        }
        // 403 o 409: se reintenta más tarde
        break;
      }
    } catch {
      // IndexedDB no disponible: no hay cola que mandar
    } finally {
      flushing.current = false;
      await countQueue();
    }
  }, [apiUrl, countQueue, loadSelf]);

  // Avisos del tablero. Sin conexión se quedan los últimos recibidos
  const loadNotices = useCallback(
    async (current: string) => {
      const res = await fetchCheckerNotices(apiUrl, current);
      if (!res.ok) return false;
      const next = typeof res.dataExtra?.nextChangeAt === "string" ? res.dataExtra.nextChangeAt : null;
      const stored: StoredNotices = { slides: Array.isArray(res.data) ? res.data : [], nextChangeAt: next };
      setNotices(stored);
      window.localStorage.setItem(NOTICES_KEY, JSON.stringify(stored));
      return true;
    },
    [apiUrl],
  );

  // Avisos: al abrir, cada 15 min y al volver la red
  useEffect(() => {
    if (!token) return;
    const refresh = () => void loadNotices(token);
    // Igual que los datos del checador: la primera carga va en una función async
    const start = async () => {
      await loadNotices(token);
    };
    void start();
    const timer = window.setInterval(refresh, NOTICES_EVERY_MS);
    const online = refresh;
    window.addEventListener("online", online);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", online);
    };
  }, [token, loadNotices]);

  // Y a la hora en que empieza o termina alguno (hora del servidor). Si en ese momento no hay red, se vacía la lista
  useEffect(() => {
    if (!token || !notices.nextChangeAt) return;
    const delay = new Date(notices.nextChangeAt).getTime() - (Date.now() + offset) + 1000;
    if (delay > MAX_TIMEOUT_MS) return;
    const timer = window.setTimeout(
      async () => {
        if (await loadNotices(token)) return;
        setNotices({ slides: [], nextChangeAt: null });
        window.localStorage.removeItem(NOTICES_KEY);
      },
      Math.max(delay, 0),
    );
    return () => window.clearTimeout(timer);
  }, [token, notices.nextChangeAt, offset, loadNotices]);

  // Con token: datos del checador al cargar y cada 10 min; la cola al volver la red y cada minuto
  useEffect(() => {
    if (!token) return;
    const start = async () => {
      if (await loadSelf(token)) await flush();
    };
    void start();
    const me = window.setInterval(() => void loadSelf(token), ME_EVERY_MS);
    const retry = window.setInterval(() => void flush(), FLUSH_EVERY_MS);
    const online = () => void flush();
    window.addEventListener("online", online);
    return () => {
      window.clearInterval(me);
      window.clearInterval(retry);
      window.removeEventListener("online", online);
    };
  }, [token, loadSelf, flush]);

  // Resultado por 4 s; sin actividad por 20 s se limpia la pantalla
  useEffect(() => {
    if (screen === "result") {
      const timer = window.setTimeout(reset, RESULT_MS);
      return () => window.clearTimeout(timer);
    }
    if (screen === "settings" || employeeNumber || password || error) {
      const timer = window.setTimeout(reset, IDLE_MS);
      return () => window.clearTimeout(timer);
    }
  }, [screen, employeeNumber, password, error, reset]);

  const activated = (newToken: string, newSelf: ICheckerSelf) => {
    saveToken(newToken);
    window.localStorage.setItem(SELF_KEY, JSON.stringify(newSelf));
    setSelf(newSelf);
    setOffset(new Date(newSelf.serverTime).getTime() - Date.now());
    setNotice(null);
    setToken(newToken);
  };

  const saveOffline = async (check: { employeeNumber: number; password: string; capturedAt: string }) => {
    try {
      await enqueueCheck(check);
      await countQueue();
      setResult({ tone: "warning", title: `Empleado #${check.employeeNumber}`, message: OFFLINE_SAVED });
    } catch {
      setResult({ tone: "error", title: "No se guardó la checada", message: "La tablet no tiene internet ni espacio para guardarla. Avisa a RH." });
    }
    setScreen("result");
  };

  const check = async () => {
    if (!token || password.length < PASSWORD_MIN || busy) return;
    const body = { employeeNumber: Number(employeeNumber), password };
    // La hora en que el empleado checó, por si hay que mandarla después
    const capturedAt = new Date().toISOString();
    setBusy(true);
    setError(null);
    if (!navigator.onLine) {
      await saveOffline({ ...body, capturedAt });
      setBusy(false);
      return;
    }
    const res = await sendCheck(apiUrl, token, body);
    setBusy(false);
    if (res.ok) {
      const data: ICheckResult = res.data;
      setResult(
        data.result === "registered" && data.check
          ? {
              tone: toneOf(data.check.status),
              title: data.employee.name,
              type: CHECK_TYPE_LABELS[data.check.type],
              time: formatTimeIn(data.timestamp, timeZone),
              message: data.check.message,
            }
          : { tone: "warning", title: data.employee.name, time: formatTimeIn(data.timestamp, timeZone), message: data.pending?.message ?? res.message },
      );
      setScreen("result");
      return;
    }
    if (isRetryable(res)) return saveOffline({ ...body, capturedAt });
    if (res.status === 401) {
      // Número o contraseña incorrectos; si el checador ya no sirve, a la activación
      setPassword("");
      setError(res.message);
      await loadSelf(token);
      return;
    }
    setEmployeeNumber("");
    setPassword("");
    setScreen("number");
    setError(res.message);
  };

  const openSettings = async () => {
    if (!(await modalConfirm("¿Abrir los ajustes de la tablet?", { title: "Ajustes", confirmText: "Abrir" }))) return;
    setLog(readLog());
    setScreen("settings");
  };

  const deactivate = async () => {
    const ok = await modalConfirm("Se borran el token y las checadas por enviar. Para volver a usarla hay que capturar un código nuevo.", {
      title: "¿Desactivar esta tablet?",
      confirmText: "Desactivar",
    });
    if (!ok) return;
    try {
      await clearQueue();
    } catch {
      // Sin IndexedDB no hay cola que borrar
    }
    window.localStorage.removeItem(SELF_KEY);
    window.localStorage.removeItem(NOTICES_KEY);
    setNotices({ slides: [], nextChangeAt: null });
    setSelf(null);
    setQueued(0);
    clearToken();
    setToken(null);
    setNotice(null);
    reset();
  };

  const digit = (value: string) => {
    setError(null);
    if (screen === "number") setEmployeeNumber((current) => (current.length < NUMBER_MAX ? current + value : current));
    else if (screen === "password") setPassword((current) => (current.length < PASSWORD_MAX ? current + value : current));
  };
  const erase = () => {
    if (screen === "number") setEmployeeNumber((current) => current.slice(0, -1));
    else setPassword((current) => current.slice(0, -1));
  };

  const hasNotices = notices.slides.length > 0;
  // Mientras alguien captura su número o contraseña no rota el carrusel
  const typing = screen !== "number" || !!employeeNumber || !!password;

  if (!token) {
    return (
      <main className="bg-base-100 flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
        <ActivationScreen apiUrl={apiUrl} tenant={tenant} notice={notice} onActivated={activated} />
      </main>
    );
  }

  if (screen === "result" && result) {
    return (
      <main className={`flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 text-center ${TONE_SCREEN[result.tone]}`} onClick={reset}>
        <p className="text-4xl font-bold sm:text-5xl">{result.title}</p>
        {result.type && <p className="text-3xl font-semibold">{result.type}</p>}
        {result.time && <p className="text-6xl font-bold tabular-nums">{result.time}</p>}
        <p className="max-w-xl text-2xl">{result.message}</p>
      </main>
    );
  }

  return (
    <main className="bg-base-100 flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xl font-bold">{self?.company.nameCompany ?? ""}</p>
          <p className="text-base-content/70 truncate">
            {self?.name ?? ""}
            {self?.branch ? ` · ${self.branch.name}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {queued > 0 && (
            <span className="badge badge-warning badge-lg gap-1">
              <WifiOff className="size-4" />
              {queued === 1 ? "1 checada por enviar" : `${queued} checadas por enviar`}
            </span>
          )}
          <button type="button" className="btn btn-ghost btn-square" aria-label="Ajustes" onClick={openSettings}>
            <Settings className="size-6" />
          </button>
        </div>
      </header>
      {banner && <div role="alert" className="alert alert-error mt-3">{banner}</div>}

      {screen === "settings" ? (
        <div className="mt-6">
          <SettingsScreen self={self} log={log} onBack={reset} onDeactivate={deactivate} />
        </div>
      ) : (
        <div className={`mt-4 flex flex-1 gap-6 ${hasNotices ? "flex-col lg:min-h-0 lg:flex-row" : "flex-col"}`}>
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 lg:order-2 lg:flex-none">
            <Clock timeZone={timeZone} offset={offset} />
            <div className="w-full text-center">
              <p className="text-lg font-medium">{screen === "number" ? "Número de empleado" : `Contraseña de #${employeeNumber}`}</p>
              {screen === "password" && <p className="text-base-content/70 text-sm">Si no tienes contraseña de checador, usa tu NIP</p>}
              <p className="bg-base-200 rounded-box mt-2 flex h-16 items-center justify-center text-4xl font-semibold tracking-[0.3em] tabular-nums">
                {screen === "number" ? employeeNumber || " " : "•".repeat(password.length) || " "}
              </p>
              {error && <p role="alert" className="text-error mt-2 text-lg font-medium">{error}</p>}
            </div>
            <Keypad onDigit={digit} onDelete={erase} />
            <div className="grid w-full grid-cols-2 gap-3">
              <button type="button" className="btn btn-lg h-16 text-xl" onClick={reset}>
                Cancelar
              </button>
              {screen === "number" ? (
                <button
                  type="button"
                  className="btn btn-primary btn-lg h-16 text-xl"
                  disabled={!employeeNumber || Number(employeeNumber) < 1}
                  onClick={() => {
                    setError(null);
                    setScreen("password");
                  }}
                >
                  Siguiente
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-lg h-16 text-xl" disabled={password.length < PASSWORD_MIN || busy} onClick={check}>
                  {busy ? <span className="loading loading-spinner" /> : "Checar"}
                </button>
              )}
            </div>
          </div>
          {/* Zona libre junto al teclado y el reloj (en pantallas chicas, debajo). Sin avisos no se pinta nada */}
          {hasNotices && (
            <div className="h-80 min-w-0 lg:order-1 lg:h-auto lg:min-h-0 lg:flex-1">
              <NoticeCarousel slides={notices.slides} paused={typing} />
            </div>
          )}
        </div>
      )}
    </main>
  );
}
