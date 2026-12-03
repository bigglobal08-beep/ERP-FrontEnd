"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth-actions";
import { tenantLogout } from "@/app/actions/tenantAuth-actions";

export type SessionContext = "admin" | "tenant";

export default function UserAvatar({
  name,
  context = "admin",
}: {
  name: string;
  context?: SessionContext;
}) {
  // Cada contexto cierra solo su propia sesión. En empresa la navegación es una carga completa
  // para que pase por proxy.ts y llegue al login de empresa, no al del admin
  const logoutAction =
    context === "tenant"
      ? async () => {
          await tenantLogout();
          // Carga completa a propósito: pasa por proxy.ts y descarta la caché del cliente de la sesión anterior
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/auth");
        }
      : logout;

  return (
    <div className="dropdown dropdown-end">
      <div tabIndex={0} role="button" className="flex cursor-pointer items-center gap-2">
        <div className="avatar avatar-placeholder">
          <div className="bg-primary/15 text-primary w-8 rounded-full">
            <span className="text-sm font-semibold">{name.charAt(0).toUpperCase()}</span>
          </div>
        </div>
        <span className="hidden max-w-32 truncate font-semibold sm:inline">{name}</span>
      </div>
      <ul
        tabIndex={-1}
        className="menu menu-sm dropdown-content bg-base-100 rounded-box z-10 mt-3 w-44 p-2 shadow"
      >
        {/* /app/profile existe en los dos contextos: en empresa el proxy lo reescribe a /tenant/app/profile */}
        <li>
          <Link href="/app/profile">
            <UserRound className="size-4" />
            Perfil
          </Link>
        </li>
        <li>
          {/* El botón va directo en el <li> para recibir el estilo del menú, igual que Perfil */}
          <button type="submit" form="logout-form">
            <LogOut className="size-4" />
            Cerrar sesión
          </button>
        </li>
      </ul>
      <form id="logout-form" action={logoutAction} className="hidden" />
    </div>
  );
}
