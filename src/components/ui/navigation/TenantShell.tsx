import { Settings } from "lucide-react";
import type { ReactNode } from "react";
import EmployeePasswordPrompt from "@/components/employeeSelf/EmployeePasswordPrompt";
import HelpLauncher from "@/components/docs/HelpLauncher";
import SessionKeeper from "@/components/login/SessionKeeper";
import { docAccessOf } from "@/lib/docs/access";
import TemporaryPasswordCard from "@/components/login/TemporaryPasswordCard";
import NotificationBell from "@/components/portal/NotificationBell";
import { CERTIFICATES_PATH, EMPLOYEES_PERMISSION, PARTICIPATION_PATH, WAGES_PATH } from "@/lib/adminEmployees/routes";
import { wageFieldVisible } from "@/lib/adminEmployees/wages";
import { PORTAL_LINKS } from "@/lib/portal/interface";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { toMenuItems, type ITenantMe } from "@/lib/tenantAuth/interface";
import { getCurrentTenant } from "@/lib/tenantSession";
import ThemeToggle from "../ThemeToggle";
import { NavItem } from "./NavItem";
import SidebarNav from "./SidebarNav";
import TopBarNav from "./TopBarNav";
import UserAvatar from "./UserAvatar";

// Número y puesto del empleado bajo su nombre
const employeeDetail = ({ employeeNumber, position }: NonNullable<ITenantMe["employee"]>) =>
  [`#${employeeNumber}`, position?.name].filter(Boolean).join(" · ");

// Igual que AppShell, pero con el menú de módulos de la empresa y sin los accesos del admin
export default async function TenantShell({ children }: { children: ReactNode }) {
  const { profile, user, employee, suggestPassword, company, modules, branches, currentBranchId, theme, palette, photoUrl } = await getCurrentTenant();

  // Empleado sin usuario: layout simple, sin el menú del ERP ni el selector de sucursal. Su portal va en la barra
  // (en pantallas chicas, en el menú del avatar)
  if (profile === "employee" || !user) {
    return (
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <nav className="app-navbar navbar bg-base-100 border-b border-base-200">
          <div className="navbar-start min-w-0">
            <span className="min-w-0 truncate px-2 font-semibold">{company.nameCompany}</span>
            {employee && (
              <ul className="menu menu-horizontal menu-sm hidden gap-1 lg:flex">
                {PORTAL_LINKS.map((link) => (
                  <NavItem key={link.route} label={link.label} route={link.route} />
                ))}
              </ul>
            )}
          </div>
          <div className="navbar-end px-4 gap-3 items-center">
            {employee && <NotificationBell />}
            <UserAvatar
              name={employee?.fullName ?? "Empleado"}
              photoUrl={photoUrl}
              detail={employee ? employeeDetail(employee) : undefined}
              context="tenant"
              profileLabel="Mi perfil"
              portalLinks={!!employee}
            />
            <ThemeToggle saved={theme} savedPalette={palette ?? null} />
          </div>
        </nav>
        <main className="min-h-0 min-w-0 overflow-y-auto p-3 md:p-6 flex-1">{children}</main>
        {suggestPassword && employee && <EmployeePasswordPrompt employeeId={employee.id} />}
        {employee && <SessionKeeper identifier={String(employee.employeeNumber)} name={employee.fullName} />}
      </div>
    );
  }

  // Ya pospuso el cambio de su contraseña temporal las veces permitidas: solo puede cambiarla (el back responde 428)
  if (user.mustChangePasswordNow) {
    return (
      <main className="flex-1 overflow-y-auto p-3 md:p-6">
        <TemporaryPasswordCard user={user} />
      </main>
    );
  }
  // Pantallas que dependen de un campo de Empleados: con ese campo oculto no aparecen en el menú (el back responde 403).
  // Salarios pide el salario diario; Participación en reportes, la participación en cálculos
  const employeeFields = moduleAccess(user, EMPLOYEES_PERMISSION).fields;
  const hiddenPaths = [
    // CONSTANCIAS OCULTAS: quita este renglón para que regrese al menú
    CERTIFICATES_PATH,
    !wageFieldVisible(employeeFields.dailyWage) && WAGES_PATH,
    employeeFields.reportsParticipation === "hidden" && PARTICIPATION_PATH,
  ].filter(Boolean);
  const menu = toMenuItems(
    hiddenPaths.length
      ? modules.map((module) => ({
          ...module,
          children: (module.children ?? []).filter((child) => !hiddenPaths.includes(child.href?.split("?")[0])),
        }))
      : modules,
  );

  return (
    <div className="flex-1 flex min-h-0 w-min-0 overflow-hidden">
      <SidebarNav
        menu={menu}
        footer={<NavItem label="Ajustes" route="/app/settings" icon={<Settings className="size-4" aria-hidden="true" />} />}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <TopBarNav
          name={user.name}
          photoUrl={photoUrl}
          menu={menu}
          context="tenant"
          companyName={company.nameCompany}
          branches={branches ?? []}
          currentBranchId={currentBranchId ?? null}
          theme={theme}
          palette={palette ?? null}
          portal={!!employee}
          bell
          help={<HelpLauncher access={docAccessOf(modules, user.role === "owner")} />}
        />
        {/* md: columna flex para que las listas y fichas (ListLayout, FormLayout fullHeight) fijen su encabezado y solo
            su cuerpo haga scroll; lo demás sigue haciendo scroll aquí. Los hijos no se encogen: uno con overflow (pestañas,
            tablas) se aplastaba a 0 de alto con contenido largo. :where() no suma especificidad, así md:flex-1 sí encoge */}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 md:flex md:flex-col md:p-6 [:where(&>*)]:shrink-0">
          {children}
        </main>
      </div>
      <SessionKeeper identifier={user.email} name={user.name} />
    </div>
  );
}
