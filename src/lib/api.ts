import { revalidatePath } from "next/cache";
import { cookies, headers as requestHeaders } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import type { ActionResponse, ApiFieldError, ApiResponse, ListArgs } from "./definitions";
import { getHostContext } from "./hostContext";
import { CURRENT_BRANCH_COOKIE, SESSION_COOKIE, TENANT_SESSION_COOKIE, VISIBLE_PATH_HEADER, safeNextPath } from "./sessionCookie";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors?: ApiFieldError[],
    // Datos extra del error (ej. a cuántas empresas afecta un 409)
    public dataExtra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

// Una lista se manda como parámetro repetido (?brand=a&brand=b)
type Query = Record<string, string | number | boolean | string[] | undefined>;

// Cada contexto manda solo su token: en un host de empresa nunca sale el del admin, ni al revés
async function sessionAuthorization(): Promise<string> {
  const context = await getHostContext();
  if (context.type === "blocked") throw new ApiError(404, "Esta página no está disponible.");
  const cookieName = context.type === "tenant" ? TENANT_SESSION_COOKIE : SESSION_COOKIE;
  const token = (await cookies()).get(cookieName)?.value;
  // Sin cookie: venció (dura lo mismo que el token) o cerró sesión
  if (!token) return context.type === "tenant" ? onUnauthorized() : redirect("/auth");
  return `Bearer ${token}`;
}

/** Mensajes para el usuario cuando la sesión vence o el servidor no responde (lo capturado sigue en pantalla). */
export const SESSION_EXPIRED_MESSAGE = "Tu sesión expiró. Vuelve a entrar para continuar: lo que capturaste sigue aquí.";
export const API_DOWN_MESSAGE = "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo: lo que capturaste sigue aquí.";

/**
 * 401 de la API. En una server action de empresa (guardar, confirmar…) no se redirige: se regresa un 401 que el
 * cliente atiende pidiendo la contraseña ahí mismo (SessionKeeper), sin salir de la pantalla ni perder lo capturado.
 * Al cargar una pantalla sí se va al login, que después regresa a esa pantalla.
 */
async function onUnauthorized(): Promise<never> {
  const context = await getHostContext();
  const incoming = await requestHeaders();
  if (context.type === "tenant" && incoming.has("next-action")) {
    throw new ApiError(401, SESSION_EXPIRED_MESSAGE, undefined, { sessionExpired: true });
  }
  const next = context.type === "tenant" ? safeNextPath(incoming.get(VISIBLE_PATH_HEADER)) : null;
  redirect(next ? `/auth/expired?next=${encodeURIComponent(next)}` : "/auth/expired");
}

function apiUrl(path: string, query?: Query): URL {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!baseUrl) throw new ApiError(500, "La API no está configurada.");
  const url = new URL(path, baseUrl);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (Array.isArray(value)) value.filter(Boolean).forEach((item) => url.searchParams.append(key, item));
    else if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  return url;
}

const MAX_USER_AGENT = 300;

/**
 * Dispositivo de la persona. La API se llama desde este servidor, así que sin estos headers el back guardaría en cada
 * documento los datos del servidor. Si un dato no viene, su header no se manda.
 */
async function clientDeviceHeaders(): Promise<Record<string, string>> {
  const incoming = await requestHeaders();
  const userAgent = incoming.get("user-agent")?.trim().slice(0, MAX_USER_AGENT);
  const ip = incoming.get("cf-connecting-ip")?.trim() || incoming.get("x-forwarded-for")?.split(",")[0].trim();
  return {
    ...(userAgent && { "X-Client-User-Agent": userAgent }),
    ...(ip && { "X-Client-IP": ip }),
  };
}

type RequestOptions = {
  body?: unknown;
  query?: Query;
  // Solo el login se llama sin sesión
  auth?: boolean;
  // Archivo tal cual (bytes) en lugar de JSON, ej. la imagen de un producto. No se combina con body
  file?: { data: ArrayBuffer; contentType: string; name?: string };
};

export async function apiRequest<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  { body, query, auth = true, file }: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { Accept: "application/json", ...(await clientDeviceHeaders()) };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (file) {
    headers["Content-Type"] = file.contentType;
    if (file.name) headers["X-File-Name"] = encodeURIComponent(file.name);
  }
  // Va antes de validar la URL: leer cookies evita que el build prerenderice datos de sesión
  if (auth) {
    headers.Authorization = await sessionAuthorization();
    // Sucursal actual (empresas con Sucursales): el back la valida contra las del usuario
    const branch = (await cookies()).get(CURRENT_BRANCH_COOKIE)?.value;
    if (branch) headers["X-Branch-Id"] = branch;
  }
  const url = apiUrl(path, query);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: file ? file.data : body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(503, API_DOWN_MESSAGE);
  }

  // Un Server Component no puede borrar cookies: lo hace el route handler /auth/expired
  if (auth && response.status === 401) await onUnauthorized();

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok || !payload) {
    throw new ApiError(response.status, payload?.message ?? "Ocurrió un error inesperado.", payload?.error, payload?.dataExtra);
  }
  return payload;
}

// Descarga un archivo del API con la sesión (ej. el Excel de productos). Lo usan los route handlers de
// descarga: el navegador recibe los bytes tal cual, sin pasar por base64 ni por una server action. Con body va por POST
export async function apiDownload(path: string, query?: Query, body?: object): Promise<{ data: ArrayBuffer; contentType: string; disposition: string | null }> {
  const authorization = await sessionAuthorization();
  const device = await clientDeviceHeaders();
  const url = apiUrl(path, query);
  let response: Response;
  try {
    response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { ...device, Authorization: authorization, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(503, "No se pudo conectar con el servidor.");
  }
  if (response.status === 401) redirect("/auth/expired");
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as ApiResponse<null> | null;
    throw new ApiError(response.status, payload?.message ?? "No se pudo descargar el archivo.", payload?.error);
  }
  return {
    data: await response.arrayBuffer(),
    contentType: response.headers.get("content-type") ?? "application/octet-stream",
    disposition: response.headers.get("content-disposition"),
  };
}

/**
 * Respuesta en vivo del API (text/event-stream), sin leerla. La usa un route handler al que llama fetch desde la
 * pantalla: sin sesión lanza un 401 en lugar de redirigir, porque ese fetch recibiría el HTML del login. signal: si la
 * persona la detiene o cierra la pestaña, se cancela también en el API.
 */
export async function apiStream(path: string, body: object, signal: AbortSignal): Promise<Response> {
  const context = await getHostContext();
  if (context.type !== "tenant") throw new ApiError(404, "Esta página no está disponible.");
  const expired = () => new ApiError(401, SESSION_EXPIRED_MESSAGE, undefined, { sessionExpired: true });
  const jar = await cookies();
  const token = jar.get(TENANT_SESSION_COOKIE)?.value;
  if (!token) throw expired();
  const branch = jar.get(CURRENT_BRANCH_COOKIE)?.value;
  const headers: Record<string, string> = {
    ...(await clientDeviceHeaders()),
    Accept: "text/event-stream, application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    ...(branch && { "X-Branch-Id": branch }),
  };
  const url = apiUrl(path);
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", signal });
  } catch {
    throw new ApiError(503, API_DOWN_MESSAGE);
  }
  if (response.status === 401) throw expired();
  return response;
}

// Convierte la llamada en ActionResponse y revalida las rutas si tuvo éxito
export async function runAction<T>(task: () => Promise<ApiResponse<T>>, revalidate?: { path: string; type?: "layout" | "page" }): Promise<ActionResponse<T>> {
  try {
    const { status, message, data, total, page, limit, dataExtra } = await task();
    if (revalidate) revalidatePath(revalidate.path, revalidate.type);
    return { success: true, status, message, data, total, page, limit, dataExtra };
  } catch (error) {
    // Deja pasar el redirect de sesión expirada
    unstable_rethrow(error);
    if (error instanceof ApiError) {
      return {
        success: false,
        status: error.status,
        message: error.message,
        fieldErrors: error.fieldErrors,
        dataExtra: error.dataExtra,
      };
    }
    return { success: false, status: 500, message: "Ocurrió un error inesperado." };
  }
}

export const listQuery = ({ page, limit, search, active }: ListArgs = {}) => ({
  page,
  limit,
  search,
  active,
});

export const pathId = (id: string) => encodeURIComponent(id);
