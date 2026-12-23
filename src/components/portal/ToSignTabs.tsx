"use client";

import { useState, type ReactNode } from "react";
import PageTitle from "@/components/ui/PageTitle";

export type ToSignTab = "permits" | "vacations" | "overtime" | "absenceActs" | "penalties" | /* "certificates" | */ "deviceWaivers";

const TABS: { id: ToSignTab; label: string }[] = [
  { id: "permits", label: "Permisos" },
  { id: "vacations", label: "Vacaciones" },
  { id: "overtime", label: "Horas extras" },
  { id: "absenceActs", label: "Actas" },
  { id: "penalties", label: "Penalizaciones" },
  // CONSTANCIAS OCULTAS
  // { id: "certificates", label: "Constancias" },
  { id: "deviceWaivers", label: "Responsivas" },
];

/**
 * Por firmar: pestañas Permisos, Vacaciones, Horas extras, Actas, Penalizaciones y Responsivas. Todas quedan montadas (solo se ocultan) para no perder lo
 * que ya se firmó al cambiar de pestaña. initial: la que abre la campana.
 */
export default function ToSignTabs({
  initial,
  panes,
  counts,
}: {
  initial: ToSignTab;
  panes: Record<ToSignTab, ReactNode>;
  counts: Record<ToSignTab, number>;
}) {
  const [tab, setTab] = useState<ToSignTab>(initial);

  return (
    <>
      <PageTitle title="Por firmar" />
      <div role="tablist" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab whitespace-nowrap ${tab === id ? "tab-active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
            {counts[id] ? ` (${counts[id]})` : ""}
          </button>
        ))}
      </div>
      {TABS.map(({ id }) => (
        <div key={id} hidden={tab !== id}>
          {panes[id]}
        </div>
      ))}
    </>
  );
}
