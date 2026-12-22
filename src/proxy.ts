import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath, SESSION_COOKIE, TENANT_SESSION_COOKIE, VISIBLE_PATH_HEADER } from "@/lib/sessionCookie";
import { resolveHostContext } from "@/lib/tenantHost";

// Carpeta de las páginas de empresa: solo se llega a ella con el rewrite de abajo
const TENANT_FOLDER = "/tenant";

// Pantalla de la tablet del checador
const CHECKER_PATH = "/checador";

const isAppPath = (pathname: string) => pathname === "/app" || pathname.startsWith("/app/");

const redirectTo = (request: NextRequest, pathname: string) => {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
};

const notFound = () => new NextResponse("No encontrado", { status: 404 });

// Solo se redirige de /auth a /app cuando el navegador abre la página. Las server actions son POST
// a la ruta actual: tras el login de empresa la cookie ya existe y el usuario sigue en /auth (aviso
// de contraseña temporal). Si se redirigiera ese POST, la acción no llegaría a ejecutarse.
const isPageRequest = (request: NextRequest) =>
  request.method === "GET" || request.method === "HEAD";

// Revisión rápida: la validación real del token la hace el backend en cada llamada
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const context = resolveHostContext(request.headers.get("host"), process.env.BASE_DOMAIN);

  // El healthcheck del contenedor responde en cualquier host
  if (pathname === "/api/health") return NextResponse.next();

  if (
    context.type === "blocked" ||
    pathname === TENANT_FOLDER ||
    pathname.startsWith(`${TENANT_FOLDER}/`)
  ) {
    return notFound();
  }

  // Cada contexto revisa solo su propia cookie
  if (context.type === "admin") {
    const hasSession = request.cookies.has(SESSION_COOKIE);
    if (isAppPath(pathname) && !hasSession) return redirectTo(request, "/auth");
    if (pathname === "/auth" && hasSession && isPageRequest(request)) {
      return redirectTo(request, "/app");
    }
    return NextResponse.next();
  }

  // Empresa: solo existen /auth, /app y /checador (tablet, pública: usa su propio token, no la cookie). Las rutas
  // del admin no se alcanzan desde aquí
  const hasSession = request.cookies.has(TENANT_SESSION_COOKIE);
  if (pathname === "/") return redirectTo(request, hasSession ? "/app" : "/auth");
  // La cookie dura lo mismo que el token: al vencer ya no viene. Abrir una pantalla va al login y regresa a ella; una
  // server action (POST) sí pasa: responde 401 y SessionKeeper pide la contraseña ahí mismo, sin perder lo capturado.
  // No abre nada: sin token la acción no llega al back
  if (isAppPath(pathname) && !hasSession && isPageRequest(request)) {
    const next = safeNextPath(`${pathname}${request.nextUrl.search}`);
    if (!next || pathname === "/app") return redirectTo(request, "/auth");
    const url = request.nextUrl.clone();
    url.pathname = "/auth";
    url.search = "";
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }
  if (pathname === "/auth" && hasSession && isPageRequest(request)) {
    return redirectTo(request, "/app");
  }
  // Olvidé mi contraseña y elegir la nueva con el enlace del correo: públicas (con o sin sesión)
  const passwordPages = pathname === "/auth/forgot" || pathname === "/auth/reset";
  if (!isAppPath(pathname) && pathname !== "/auth" && pathname !== "/auth/expired" && !passwordPages && pathname !== CHECKER_PATH) {
    return notFound();
  }

  const url = request.nextUrl.clone();
  url.pathname = `${TENANT_FOLDER}${pathname}`;
  // Ruta visible (con filtros): si la sesión vence al cargar la pantalla, el login regresa aquí
  const headers = new Headers(request.headers);
  headers.set(VISIBLE_PATH_HEADER, `${pathname}${request.nextUrl.search}`);
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  // Todo menos archivos estáticos e internos de Next: el contexto se decide por host en cada ruta
  matcher: ["/((?!_next/|__nextjs|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
