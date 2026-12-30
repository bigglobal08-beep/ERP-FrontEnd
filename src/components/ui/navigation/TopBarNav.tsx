"use client";

import type { ReactNode } from "react";
import NotificationBell from "@/components/portal/NotificationBell";
import type { IMenuItem } from "@/lib/menu/interface";
import type { ISessionBranch } from "@/lib/tenantAuth/interface";
import type { ThemePreference } from "@/lib/theme";
import BranchSwitcher from "./BranchSwitcher";
import ConditionalRender from "../ConditionalRender";
import ThemeToggle from "../ThemeToggle";
import { NavItem } from "./NavItem";
import NavMenuItems from "./NavMenuItems";
import UserAvatar, { type SessionContext } from "./UserAvatar";

export default function TopBarNav({
  name,
  photoUrl,
  menu,
  context = "admin",
  companyName,
  branches = [],
  currentBranchId = null,
  theme,
  palette,
  portal = false,
  bell = false,
  help,
}: {
  name: string;
  photoUrl?: string | null;
  menu: IMenuItem[];
  context?: SessionContext;
  companyName?: string;
  // Empresas con Sucursales: el selector de sucursal actual
  branches?: ISessionBranch[];
  currentBranchId?: string | null;
  // Tema guardado en la cuenta
  theme?: ThemePreference | null;
  // Plantilla de Apariencia guardada en la cuenta (solo empresa)
  palette?: string | null;
  // Usuario ligado a un empleado: "Mi portal" en el menú del avatar
  portal?: boolean;
  // Usuario de una empresa: su campana del ERP (incluye los avisos de su empleado si está ligado)
  bell?: boolean;
  // Botón de ayuda (Documentación y Ctrl+K)
  help?: ReactNode;
}) {
  return (
    <nav className="app-navbar navbar bg-base-100 border-b border-base-200">
      <div className="navbar-start w-auto min-w-0 flex-1 gap-2 md:w-1/2 md:flex-none">
        <div className="dropdown">
          <div
            tabIndex={0}
            role="button"
            aria-label="Abrir menú"
            className="btn btn-ghost btn-circle md:hidden"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 6h16M4 12h16M4 18h7"
              />
            </svg>
          </div>
          <ul
            tabIndex={-1}
            className="menu menu-sm dropdown-content bg-base-100 rounded-box z-10 mt-3 w-64 p-2 shadow"
          >
            <NavMenuItems items={menu} />
            <hr className="my-2 border border-base-200" />
            <NavItem label={context === "tenant" ? "Ajustes" : "Configuración"} route="/app/settings" />
          </ul>
        </div>
        <ConditionalRender cond={!!companyName}>
          {/* En el celular no caben los dos: con varias sucursales se queda la sucursal */}
          <span className={`min-w-0 truncate px-2 font-semibold ${branches.length > 1 ? "hidden sm:inline" : ""}`}>{companyName}</span>
        </ConditionalRender>
      </div>
      <div className="navbar-end w-auto shrink-0 items-center gap-1 px-1 sm:gap-3 sm:px-4 md:w-1/2">
        <BranchSwitcher branches={branches} currentBranchId={currentBranchId} />
        {help}
        {bell && <NotificationBell source="erp" />}
        <UserAvatar name={name} photoUrl={photoUrl} context={context} portalLinks={portal} />
        <ThemeToggle saved={theme} savedPalette={palette} />
      </div>
    </nav>
  );
}
