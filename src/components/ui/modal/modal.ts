// API global de modales: se puede llamar desde componentes, hooks o código fuera de React
// (helpers de fetch, interceptores de API). <ModalProvider /> en el layout los dibuja.

import { unstable_isUnrecognizedActionError as isUnrecognizedAction } from "next/navigation";

export type ModalVariant = "info" | "success" | "warning" | "error" | "confirm";

export type ModalOptions = {
  title?: string;
  // Texto del botón principal ("Aceptar" / "Confirmar")
  confirmText?: string;
  // Solo confirm: texto del botón secundario
  cancelText?: string;
  // Solo confirm: botón principal en rojo para acciones destructivas
  danger?: boolean;
};

export type ModalPromptConfig = {
  label?: string;
  inputType?: "text" | "password";
  minLength?: number;
  maxLength?: number;
  // Texto con que abre el campo (ej. el correo del usuario)
  defaultValue?: string;
};

export type ModalRequest = ModalOptions & {
  id: number;
  variant: ModalVariant;
  message: string;
  // Si existe, el modal pide un dato antes de confirmar
  prompt?: ModalPromptConfig;
  resolve: (confirmed: boolean, value?: string) => void;
};

export type LoadingRequest = { id: number; message?: string };

type ModalState = {
  // Cola: se muestra un modal a la vez, en el orden en que se pidieron
  queue: ModalRequest[];
  loadings: LoadingRequest[];
};

let state: ModalState = { queue: [], loadings: [] };
let nextId = 1;
const listeners = new Set<() => void>();

function setState(next: ModalState) {
  state = next;
  listeners.forEach((listener) => listener());
}

// --- Para useSyncExternalStore en <ModalProvider /> ---

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = () => state;

const emptyState: ModalState = { queue: [], loadings: [] };
export const getServerSnapshot = () => emptyState;

// Cierra el modal actual y resuelve su promesa
export function resolveModal(id: number, confirmed: boolean, value?: string) {
  const modal = state.queue.find((m) => m.id === id);
  if (!modal) return;
  setState({ ...state, queue: state.queue.filter((m) => m.id !== id) });
  modal.resolve(confirmed, value);
}

// --- API pública ---

function open(variant: ModalVariant, message: string, options?: ModalOptions) {
  return new Promise<boolean>((resolve) => {
    setState({
      ...state,
      queue: [
        ...state.queue,
        { ...options, id: nextId++, variant, message, resolve },
      ],
    });
  });
}

// Acepta string, Error o cualquier cosa lanzada en un catch
function toMessage(error: unknown) {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Ocurrió un error inesperado.";
}

/** Aviso informativo. Se resuelve al cerrarlo. */
export const modalAlert = (message: string, options?: ModalOptions) =>
  open("info", message, options).then(() => undefined);

export const modalSuccess = (message: string, options?: ModalOptions) =>
  open("success", message, options).then(() => undefined);

export const modalWarning = (message: string, options?: ModalOptions) =>
  open("warning", message, options).then(() => undefined);

/** Error: recibe un mensaje o directamente lo capturado en un `catch`. */
export const modalError = (error: unknown, options?: ModalOptions) =>
  open("error", toMessage(error), options).then(() => undefined);

/** Confirmación: `true` si acepta, `false` si cancela o cierra. */
export const modalConfirm = (message: string, options?: ModalOptions) =>
  open("confirm", message, options);

/** Confirmación que pide un dato (motivo, contraseña). Regresa el texto o null si cancela. */
export const modalPrompt = (
  message: string,
  { label, inputType, minLength, maxLength, defaultValue, ...options }: ModalOptions & ModalPromptConfig = {},
) =>
  new Promise<string | null>((resolve) => {
    setState({
      ...state,
      queue: [
        ...state.queue,
        {
          ...options,
          id: nextId++,
          variant: "confirm",
          message,
          prompt: { label, inputType, minLength, maxLength, defaultValue },
          resolve: (confirmed, value) => resolve(confirmed ? (value ?? "") : null),
        },
      ],
    });
  });

/**
 * Pantalla de carga que bloquea la interacción. Devuelve la función para cerrarla.
 * Admite varias a la vez: el overlay sigue visible hasta que se cierran todas.
 */
export function alertLoading(message?: string) {
  const id = nextId++;
  setState({ ...state, loadings: [...state.loadings, { id, message }] });
  return () =>
    setState({ ...state, loadings: state.loadings.filter((l) => l.id !== id) });
}

/**
 * Sesión vencida en una acción (status 401 con dataExtra.sessionExpired): quien la atiende (SessionKeeper) pide la
 * contraseña ahí mismo. Se registra desde el layout para no importar acciones aquí.
 */
type SessionExpiredHandler = () => Promise<boolean>;
let sessionExpiredHandler: SessionExpiredHandler | null = null;
export function setSessionExpiredHandler(handler: SessionExpiredHandler | null) {
  sessionExpiredHandler = handler;
}
const isSessionExpired = (value: unknown): value is { success: false; status: 401; message: string; dataExtra?: Record<string, unknown> } =>
  !!value &&
  typeof value === "object" &&
  (value as { success?: unknown }).success === false &&
  (value as { status?: unknown }).status === 401 &&
  !!(value as { dataExtra?: { sessionExpired?: unknown } }).dataExtra?.sessionExpired;

/**
 * Si la respuesta es de sesión vencida, pide volver a entrar sin salir de la pantalla. Regresa la misma respuesta con
 * un mensaje que dice qué hacer (volver a intentarlo); handled evita pedirla dos veces (useActionError).
 */
export async function handleSessionExpired<T>(result: T): Promise<T> {
  if (!isSessionExpired(result) || result.dataExtra?.handled || !sessionExpiredHandler) return result;
  const renewed = await sessionExpiredHandler();
  return {
    ...result,
    message: renewed ? "Listo, ya volviste a entrar. Intenta de nuevo: lo que capturaste sigue aquí." : result.message,
    dataExtra: { ...result.dataExtra, handled: true, renewed },
  } as T;
}

let reloadAsked = false;
let reloadOpen = false;
/**
 * Se publicó una versión nueva y esta pestaña es de la anterior: hay que recargarla. Lo que corre solo (ej. la campana)
 * lo pregunta una vez; lo que hace el usuario (byUser), cada vez, porque no se guardó.
 */
export function askReload(byUser = false) {
  if (reloadOpen || (reloadAsked && !byUser)) return;
  reloadAsked = true;
  reloadOpen = true;
  const message = byUser
    ? "El sistema se actualizó y esto no se guardó. Recarga la página y vuelve a intentarlo; si estabas capturando, copia antes lo que necesites."
    : "El sistema se actualizó. Recarga la página para seguir; si estabas capturando, copia antes lo que necesites.";
  void modalConfirm(message, { title: "Hay una versión nueva", confirmText: "Recargar", cancelText: "Después" }).then((reload) => {
    reloadOpen = false;
    if (reload) window.location.reload();
  });
}

/** Muestra la carga mientras se resuelve la promesa y la cierra siempre, aunque falle. */
export async function withLoading<T>(
  task: Promise<T> | (() => Promise<T>),
  message?: string,
): Promise<T> {
  const close = alertLoading(message);
  let result: T;
  try {
    result = await (typeof task === "function" ? task() : task);
  } catch (error) {
    if (isUnrecognizedAction(error)) askReload(true);
    throw error;
  } finally {
    close();
  }
  return handleSessionExpired(result);
}

export const modal = {
  alert: modalAlert,
  success: modalSuccess,
  warning: modalWarning,
  error: modalError,
  confirm: modalConfirm,
  prompt: modalPrompt,
  loading: alertLoading,
  withLoading,
};

/** Para quien prefiera la forma de hook; son las mismas funciones globales. */
export const useModal = () => modal;
