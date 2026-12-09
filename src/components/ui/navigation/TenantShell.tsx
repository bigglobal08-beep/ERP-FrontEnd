import type { ReactNode } from "react";
import TemporaryPasswordCard from "@/components/login/TemporaryPasswordCard";
import { toMenuItems } from "@/lib/tenantAuth/interface";
import { getCurrentTenant } from "@/lib/tenantSession";
import SidebarNav from "./SidebarNav";
import TopBarNav from "./TopBarNav";

// Igual que AppShell, pero con el menú de módulos de la empresa y sin los accesos del admin
export default async function TenantShell({ children }: { children: ReactNode }) {
  const { user, company, modules, branches, currentBranchId } = await getCurrentTenant();
  // Ya pospuso el cambio de su contraseña temporal las veces permitidas: solo puede cambiarla (el back responde 428)
  if (user.mustChangePasswordNow) {
    return (
      <main className="flex-1 overflow-y-auto p-3 md:p-6">
        <TemporaryPasswordCard user={user} />
      </main>
    );
  }
  const menu = toMenuItems(modules);

  return (
    <div className="flex-1 flex min-h-0 w-min-0 overflow-hidden">
      <SidebarNav menu={menu} />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <TopBarNav
          name={user.name}
          menu={menu}
          context="tenant"
          companyName={company.nameCompany}
          branches={branches ?? []}
          currentBranchId={currentBranchId ?? null}
        />
        {/* md: columna flex para que las listas y fichas (ListLayout, FormLayout fullHeight) fijen su encabezado y solo
            su cuerpo haga scroll; lo demás sigue haciendo scroll aquí */}
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 md:flex md:flex-col md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
