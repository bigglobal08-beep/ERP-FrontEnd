import { Suspense } from "react";
import { fetchTenantUserOptions } from "@/app/actions/branches-actions";
import { fetchInventorySettings, fetchStockKeeperPositions } from "@/app/actions/inventory-actions";
import BranchesSettings, { type SettingsTab } from "@/components/branches/BranchesSettings";
import InventorySettingsForm from "@/components/inventory/InventorySettingsForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { INVENTORY_REQUIRED_MODULES } from "@/lib/inventory/routes";
import { INVENTORY_SETTINGS_PERMISSION } from "@/lib/inventory/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

/** Configuración del módulo Sucursales: una pestaña por sección que el usuario puede ver (hoy, Inventario). */
async function InventorySettingsView() {
  const { user, modules } = await getCurrentTenantUser();
  if (!INVENTORY_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Inventario (requiere también Sucursales)." />;
  }
  // Permisos por pestaña (el dueño todo; el back también lo valida)
  const inventory = moduleAccess(user, INVENTORY_SETTINGS_PERMISSION);
  const tabs: SettingsTab[] = [];

  if (inventory.read) {
    const [settings, users, positions] = await Promise.all([fetchInventorySettings(), fetchTenantUserOptions(), fetchStockKeeperPositions()]);
    tabs.push({
      id: "inventory",
      label: "Inventario",
      content:
        settings.success && settings.data ? (
          <InventorySettingsForm
            key={settings.data.updatedAt}
            settings={settings.data}
            users={users.success ? (users.data ?? []) : []}
            positions={positions.success ? { source: positions.dataExtra?.source === "employee" ? "employee" : "user", options: positions.data ?? [] } : null}
            canEdit={inventory.update}
            fieldAccess={inventory.fields}
          />
        ) : (
          <StateMessage variant="error" message={settings.message} />
        ),
    });
  }

  if (!tabs.length) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de sucursales." />;
  return (
    <>
      <PageTitle title="Configuración" />
      <BranchesSettings tabs={tabs} />
    </>
  );
}

export default function PageBranchesSettings() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando configuración..." />}>
      <InventorySettingsView />
    </Suspense>
  );
}
