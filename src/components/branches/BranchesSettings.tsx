"use client";

import { useState, type ReactNode } from "react";
import FormTabs from "@/components/ui/form/FormTabs";

export type SettingsTab = { id: string; label: string; content: ReactNode };

/**
 * Configuración del módulo Sucursales en pestañas (Inventario; después las que se agreguen). Cada pestaña trae su
 * propio formulario; se ocultan sin desmontarse para no perder lo que se está editando al cambiar de pestaña.
 */
export default function BranchesSettings({ tabs }: { tabs: SettingsTab[] }) {
  const [tab, setTab] = useState(tabs[0]?.id ?? "");
  return (
    <div className="flex min-h-0 flex-col md:flex-1">
      <FormTabs tabs={tabs} value={tab} onChange={setTab} />
      {tabs.map((item) => (
        <div key={item.id} className={tab === item.id ? "flex min-h-0 flex-col md:flex-1" : "hidden"}>
          {item.content}
        </div>
      ))}
    </div>
  );
}
