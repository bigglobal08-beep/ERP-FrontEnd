import { NextResponse, type NextRequest } from "next/server";
import { ApiError, apiStream, pathId } from "@/lib/api";

const failure = (message: string, status: number, dataExtra?: Record<string, unknown>) =>
  NextResponse.json({ message, dataExtra }, { status, headers: { "Cache-Control": "no-store" } });

// Solo la propia pantalla: el Origin lo pone el navegador y otra página no lo puede cambiar
function sameOrigin(request: NextRequest): boolean {
  try {
    return new URL(request.headers.get("origin") ?? "").host === request.headers.get("host")?.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * POST /app/ai-chat/stream/<conversación> con { text }. Reenvía la respuesta en vivo del API con la sesión de la cookie
 * (el token nunca llega al navegador) y sin leerla: pasa tal cual va llegando.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return failure("Petición no permitida.", 403);
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== "string") return failure("Escribe un mensaje.", 400);
  try {
    // signal: Detener o cerrar la pestaña cancela también en el API, y la IA deja de gastar
    const response = await apiStream(`/tenant/ai/conversations/${pathId(id)}/messages`, { text: body.text }, request.signal);
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message, error.status, error.dataExtra);
    return failure("Ocurrió un error inesperado.", 500);
  }
}
