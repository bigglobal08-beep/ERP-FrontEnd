import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { clearTenantSessionCookie } from "@/lib/session";

// La API respondió 401 o 403: se borra la cookie de empresa para que el proxy no regrese a /app
export async function GET(request: NextRequest) {
  await clearTenantSessionCookie();
  const suspended = request.nextUrl.searchParams.get("reason") === "suspended";
  redirect(suspended ? "/auth?suspended=1" : "/auth?expired=1");
}
