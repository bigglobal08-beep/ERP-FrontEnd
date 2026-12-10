// Llamadas de la tablet del checador. Excepción a la regla de server actions: la tablet no tiene sesión de usuario
// (cookie), usa su propio token de dispositivo (audiencia "checker") guardado en localStorage y llama al API directo
// desde el navegador. El token solo sirve para checar y se revoca desde el admin.
import type { ICheckerSelf, ICheckResult } from "@/lib/adminEmployees/attendance";

const TOKEN_KEY = "gia-checker-token";
/** Sin respuesta en 8 s cuenta como sin conexión. */
const TIMEOUT_MS = 8000;

export const readToken = () => window.localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => window.localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => window.localStorage.removeItem(TOKEN_KEY);

/** status 0 = sin red o sin respuesta a tiempo. */
export type ApiResult<T> = { ok: true; data: T; message: string } | { ok: false; status: number; message: string };

/** Sin red, sin respuesta o error del servidor: se puede reintentar más tarde. */
export const isRetryable = (result: ApiResult<unknown>) => !result.ok && (result.status === 0 || result.status >= 500);

async function call<T>(apiUrl: string, method: "GET" | "POST", path: string, { body, token }: { body?: unknown; token?: string | null } = {}): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(new URL(path, apiUrl), {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as { message?: string; data?: T } | null;
    if (!res.ok) return { ok: false, status: res.status, message: json?.message || "No se pudo completar la operación" };
    return { ok: true, data: json?.data as T, message: json?.message ?? "" };
  } catch {
    return { ok: false, status: 0, message: "Sin conexión" };
  } finally {
    window.clearTimeout(timer);
  }
}

export const activateChecker = (apiUrl: string, body: { tenant: string; code: string; label: string | null }) =>
  call<{ token: string; checker: ICheckerSelf }>(apiUrl, "POST", "/tenant/checker/activate", { body });

export const fetchCheckerSelf = (apiUrl: string, token: string) => call<ICheckerSelf>(apiUrl, "GET", "/tenant/checker/me", { token });

export const sendCheck = (apiUrl: string, token: string, body: { employeeNumber: number; nip: string; capturedAt?: string }) =>
  call<ICheckResult>(apiUrl, "POST", "/tenant/checker/checks", { body, token });
