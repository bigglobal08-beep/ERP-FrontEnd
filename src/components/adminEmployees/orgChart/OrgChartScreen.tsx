"use client";

import { TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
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

const PHOTOS_STORAGE_KEY = "erp-org-chart-photos";
const noSubscribe = () => () => {};

function savedShowPhotos(): boolean {
  try {
    return window.localStorage.getItem(PHOTOS_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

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

  // En el servidor siempre apagado; en el navegador, lo guardado hasta que se mueva el switch
  const saved = useSyncExternalStore(noSubscribe, savedShowPhotos, () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const showPhotos = chosen ?? saved;

  const changeShowPhotos = (show: boolean) => {
    setChosen(show);
    try {
      window.localStorage.setItem(PHOTOS_STORAGE_KEY, String(show));
    } catch {
      // Sin localStorage el switch funciona igual, solo no se recuerda
    }
  };

  // Con aviso ya se muestra el completo: se quita el departamento de la URL sin volver a pedir datos
  useEffect(() => {
    if (notice) window.history.replaceState(null, "", window.location.pathname);
  }, [notice]);

  // Solo la empresa: todavía no hay nadie que dibujar
  const empty = !nodes.length || (nodes.length === 1 && nodes[0].type === "company");

  return (
    <PendingNavigationRoot>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <DepartmentFilter departments={departments} departmentId={departmentId} />
        {!empty && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              role="switch"
              className="toggle toggle-sm"
              checked={showPhotos}
              onChange={(event) => changeShowPhotos(event.target.checked)}
            />
            Mostrar fotos
          </label>
        )}
      </div>
      {notice && (
        <div role="alert" className="alert alert-warning alert-soft mb-3">
          <TriangleAlert className="size-5" aria-hidden="true" />
          <span>{notice.replace(/\.\s*$/, "")}. Se muestra el organigrama completo.</span>
        </div>
      )}
      <PendingSwap skeleton={<LoadingPage message="Cargando organigrama..." />}>
        {empty ? (
          <StateMessage message="Todavía no hay empleados activos." />
        ) : (
          <OrgChartCanvas
            nodes={nodes}
            showPhotos={showPhotos}
            // Sin permiso de Empleados el clic no hace nada
            onOpenEmployee={canOpenEmployee ? (id) => router.push(employeeHref(id)) : undefined}
          />
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
