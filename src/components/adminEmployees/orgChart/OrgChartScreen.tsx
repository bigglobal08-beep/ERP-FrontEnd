"use client";

import { TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import StateMessage from "@/components/ui/StateMessage";
import type { IOrgNode } from "@/lib/adminEmployees/interface";
import { employeeHref } from "@/lib/adminEmployees/routes";

// Solo en el navegador: d3-org-chart mide la ventana y dibuja en el DOM
const OrgChartCanvas = dynamic(() => import("./OrgChartCanvas"), {
  ssr: false,
  loading: () => <LoadingPage message="Dibujando organigrama..." />,
});

type Props = {
  nodes: IOrgNode[];
  departments: { id: string; name: string }[];
  departmentId?: string;
  /** Mensaje del back cuando el departamento pedido ya no existe (se muestra el completo). */
  notice?: string;
  canOpenEmployee: boolean;
};

function DepartmentFilter({ departments, departmentId }: Pick<Props, "departments" | "departmentId">) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  return (
    <select
      aria-label="Filtrar por departamento"
      className="select select-sm w-56"
      value={departmentId ?? ""}
      onChange={(event) => navigate(event.target.value ? `${pathname}?departmentId=${encodeURIComponent(event.target.value)}` : pathname)}
    >
      <option value="">Departamento: todos</option>
      {departments.map((department) => (
        <option key={department.id} value={department.id}>
          {department.name}
        </option>
      ))}
    </select>
  );
}

/** Organigrama de los empleados activos, completo o de un departamento (?departmentId). */
export default function OrgChartScreen({ nodes, departments, departmentId, notice, canOpenEmployee }: Props) {
  const router = useRouter();

  // Con aviso ya se muestra el completo: se quita el departamento de la URL sin volver a pedir datos
  useEffect(() => {
    if (notice) window.history.replaceState(null, "", window.location.pathname);
  }, [notice]);

  // Solo la empresa: todavía no hay nadie que dibujar
  const empty = nodes.length <= 1 && nodes[0]?.type === "company";

  return (
    <PendingNavigationRoot>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DepartmentFilter departments={departments} departmentId={departmentId} />
      </div>
      {notice && (
        <div role="alert" className="alert alert-warning alert-soft mb-3">
          <TriangleAlert className="size-5" aria-hidden="true" />
          <span>{notice.replace(/\.\s*$/, "")}. Se muestra el organigrama completo.</span>
        </div>
      )}
      <PendingSwap skeleton={<LoadingPage message="Cargando organigrama..." />}>
        {empty || !nodes.length ? (
          <StateMessage message="Todavía no hay empleados activos." />
        ) : (
          <OrgChartCanvas
            nodes={nodes}
            // Sin permiso de Empleados el clic no hace nada
            onOpenEmployee={canOpenEmployee ? (id) => router.push(employeeHref(id)) : undefined}
          />
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
