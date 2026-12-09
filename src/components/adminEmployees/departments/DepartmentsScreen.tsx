"use client";

import { useState } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import type { IDepartment, IPosition } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import DepartmentsTab from "./DepartmentsTab";
import PositionsTab from "./PositionsTab";

type TabId = "departments" | "positions";

/** Departamentos y, en otra pestaña, sus puestos (misma sección de permisos). La pestaña va en ?tab. */
export default function DepartmentsScreen({
  departments,
  positions,
  access,
  initialTab,
}: {
  departments: ActionResponse<IDepartment[]>;
  positions: ActionResponse<IPosition[]>;
  access: IModuleAccess;
  initialTab?: string;
}) {
  const [tab, setTab] = useState<TabId>(initialTab === "positions" ? "positions" : "departments");

  // La pestaña va en la URL sin navegar (no vuelve a pedir datos): sirve para recargar o compartir el enlace
  const changeTab = (id: string) => {
    setTab(id as TabId);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  const common = { canCreate: access.create, canUpdate: access.update, fieldAccess: access.fields };

  return (
    <>
      <FormTabs
        tabs={[
          { id: "departments", label: "Departamentos" },
          { id: "positions", label: "Puestos" },
        ]}
        value={tab}
        onChange={changeTab}
      />
      <div role="tabpanel" hidden={tab !== "departments"}>
        <DepartmentsTab departments={departments} {...common} />
      </div>
      <div role="tabpanel" hidden={tab !== "positions"}>
        <PositionsTab positions={positions} departments={departments.data ?? []} {...common} />
      </div>
    </>
  );
}
