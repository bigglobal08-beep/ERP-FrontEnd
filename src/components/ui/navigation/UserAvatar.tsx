"use client";

import { BookUser, Clock, FileSignature, Inbox, LogOut, Palmtree, PenLine, UserRound } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth-actions";
import { tenantLogout } from "@/app/actions/tenantAuth-actions";
import { MY_DIRECTORY_PATH, MY_OVERTIME_PATH, MY_PERMITS_PATH, MY_SIGNATURE_PATH, MY_VACATIONS_PATH, TO_SIGN_PATH } from "@/lib/portal/interface";

export type SessionContext = "admin" | "tenant";

export default function UserAvatar({
  name,
  context = "admin",
  detail,
  profileLabel = "Perfil",
  portalLinks = false,
}: {
  name: string;
  context?: SessionContext;
  // Segunda línea bajo el nombre (ej. el número y el puesto del empleado)
  detail?: string;
  profileLabel?: string;
  // Personas con portal (empleado o usuario ligado): sus pantallas en el menú
  portalLinks?: boolean;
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
        {detail ? (
          <span className="hidden min-w-0 flex-col leading-tight sm:flex">
            <span className="max-w-48 truncate font-semibold">{name}</span>
            <span className="text-base-content/60 max-w-48 truncate text-xs">{detail}</span>
          </span>
        ) : (
          <span className="hidden max-w-32 truncate font-semibold sm:inline">{name}</span>
        )}
      </div>
      <ul
        tabIndex={-1}
        className="menu menu-sm dropdown-content bg-base-100 rounded-box z-10 mt-3 w-44 p-2 shadow"
      >
        {portalLinks && (
          <>
            <li className="menu-title">Mi portal</li>
            <li>
              <Link href={MY_PERMITS_PATH}>
                <FileSignature className="size-4" />
                Mis permisos
              </Link>
            </li>
            <li>
              <Link href={MY_VACATIONS_PATH}>
                <Palmtree className="size-4" />
                Mis vacaciones
              </Link>
            </li>
            <li>
              <Link href={MY_OVERTIME_PATH}>
                <Clock className="size-4" />
                Mis horas extras
              </Link>
            </li>
            <li>
              <Link href={TO_SIGN_PATH}>
                <Inbox className="size-4" />
                Por firmar
              </Link>
            </li>
            <li>
              <Link href={MY_SIGNATURE_PATH}>
                <PenLine className="size-4" />
                Mi firma
              </Link>
            </li>
            <li>
              <Link href={MY_DIRECTORY_PATH}>
                <BookUser className="size-4" />
                Directorio
              </Link>
            </li>
            <hr className="border-base-200 my-1" />
          </>
        )}
        {/* /app/profile existe en los dos contextos: en empresa el proxy lo reescribe a /tenant/app/profile */}
        <li>
          <Link href="/app/profile">
            <UserRound className="size-4" />
            {profileLabel}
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
