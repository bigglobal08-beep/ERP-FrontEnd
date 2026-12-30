"use client";

import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import PageTitle from "@/components/ui/PageTitle";
import type { IDepartment, IHierarchyLevel, IPosition } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import DepartmentsTab from "./DepartmentsTab";
import PositionsTab from "./PositionsTab";

type TabId = "departments" | "positions";

/** Departamentos y, en otra pestaña, sus puestos (misma sección de permisos). La pestaña va en ?tab. */
export default function DepartmentsScreen({
  departments,
  positions,
  levels,
  access,
  initialTab,
  actions,
}: {
  departments: ActionResponse<IDepartment[]>;
  positions: ActionResponse<IPosition[]>;
  // Jerarquía de la empresa: columnas y campos de los cargos
  levels: IHierarchyLevel[];
  access: IModuleAccess;
  initialTab?: string;
  // Botones del encabezado que resuelve el servidor (Organigrama)
  actions?: ReactNode;
}) {
  const [tab, setTab] = useState<TabId>(initialTab === "positions" ? "positions" : "departments");

  // Diálogo de alta abierto desde el encabezado: crea lo de la pestaña que se ve
  const [creating, setCreating] = useState<TabId | null>(null);

  // La pestaña va en la URL sin navegar (no vuelve a pedir datos): sirve para recargar o compartir el enlace
  const changeTab = (id: string) => {
    setTab(id as TabId);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  const common = { canUpdate: access.update, fieldAccess: access.fields, onCloseCreate: () => setCreating(null) };

  return (
    <>
      <PageTitle title="Departamentos">
        {actions}
        {access.create && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setCreating(tab)}>
            <Plus className="size-4" aria-hidden="true" />
            {tab === "departments" ? "Nuevo departamento" : "Nuevo puesto"}
          </button>
        )}
      </PageTitle>
      <FormTabs
        tabs={[
          { id: "departments", label: "Departamentos" },
          { id: "positions", label: "Puestos" },
        ]}
        value={tab}
        onChange={changeTab}
      />
      <div role="tabpanel" hidden={tab !== "departments"}>
        <DepartmentsTab departments={departments} levels={levels} creating={creating === "departments"} {...common} />
      </div>
      <div role="tabpanel" hidden={tab !== "positions"}>
        <PositionsTab positions={positions} departments={departments.data ?? []} creating={creating === "positions"} {...common} />
      </div>
    </>
  );
}
