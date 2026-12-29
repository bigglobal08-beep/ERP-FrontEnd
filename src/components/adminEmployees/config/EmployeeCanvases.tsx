"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchEmployeeCanvases } from "@/app/actions/employeeCanvas-actions";
import CanvasFormats from "@/components/settings/documentCanvas/CanvasFormats";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { handleSessionExpired } from "@/components/ui/modal/modal";
import type { IEmployeeCanvases } from "@/lib/adminEmployees/documentCanvases";
import { isDocumentFormat, type DocumentFormat } from "@/lib/adminEmployees/documentSettings";
import type { ActionResponse } from "@/lib/definitions";
import { EMPLOYEE_DESIGNER } from "./employeeDesigner";

/** Diseñador de los documentos de RH. Pide los formatos al abrirse y después de cada cambio. */
export default function EmployeeCanvases({ editable, onEditTexts }: { editable: boolean; onEditTexts: (type: DocumentFormat) => void }) {
  const [res, setRes] = useState<ActionResponse<IEmployeeCanvases> | null>(null);

  const load = useCallback(async () => {
    const next = await handleSessionExpired(
      await fetchEmployeeCanvases().catch((): ActionResponse<IEmployeeCanvases> => ({ success: false, status: 503, message: "No se pudo conectar con el servidor." })),
    );
    // Si falla al recargar, se queda lo que ya se veía
    setRes((current) => (next.success || !current?.success ? next : current));
  }, []);

  useEffect(() => {
    void (async () => load())();
  }, [load]);

  if (!res) return <LoadingPage message="Cargando formatos..." />;
  if (!res.success || !res.data) {
    return (
      <div className="flex flex-col items-center gap-3">
        <StateMessage variant="error" message={res.message} />
        <button type="button" className="btn btn-sm" onClick={() => void load()}>
          Reintentar
        </button>
      </div>
    );
  }
  const { brand, groups } = res.data;
  return (
    <CanvasFormats
      // CONSTANCIAS OCULTAS: sin su formato, igual que en "Logos y textos". Para regresarlo, usa groups
      groups={groups.filter((group) => group.type !== "certificates")}
      brand={brand}
      designer={EMPLOYEE_DESIGNER}
      readOnly={!editable}
      onSaved={() => void load()}
      onEditTexts={(type) => isDocumentFormat(type) && onEditTexts(type)}
    />
  );
}
