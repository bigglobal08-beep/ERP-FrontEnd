import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { clearTenantSessionCookie } from "@/lib/session";

// Avisos del login por razón: cada uno es un texto fijo del login, no lo que diga la URL
const REASONS: Record<string, string> = {
  suspended: "/auth?suspended=1",
  // La empresa ya no tiene Administración de empleados: un empleado sin usuario no puede entrar
  employees: "/auth?employees=1",
};

// La API respondió 401 o 403: se borra la cookie de empresa para que el proxy no regrese a /app
export async function GET(request: NextRequest) {
  await clearTenantSessionCookie();
  redirect(REASONS[request.nextUrl.searchParams.get("reason") ?? ""] ?? "/auth?expired=1");
}
