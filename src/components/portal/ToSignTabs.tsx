"use client";

import { useState, type ReactNode } from "react";
import PageTitle from "@/components/ui/PageTitle";

type Tab = "permits" | "vacations";

/**
 * Por firmar: pestañas Permisos y Vacaciones. Las dos quedan montadas (solo se ocultan) para no perder lo que ya se
 * firmó al cambiar de pestaña. initial: la que abre la campana.
 */
export default function ToSignTabs({
  initial,
  permits,
  vacations,
  counts,
}: {
  initial: Tab;
  permits: ReactNode;
  vacations: ReactNode;
  counts: { permits: number; vacations: number };
}) {
  const [tab, setTab] = useState<Tab>(initial);

  return (
    <>
      <PageTitle title="Por firmar" />
      <div role="tablist" className="tabs tabs-border mb-3">
        <button type="button" role="tab" className={`tab ${tab === "permits" ? "tab-active" : ""}`} onClick={() => setTab("permits")}>
          Permisos{counts.permits ? ` (${counts.permits})` : ""}
        </button>
        <button type="button" role="tab" className={`tab ${tab === "vacations" ? "tab-active" : ""}`} onClick={() => setTab("vacations")}>
          Vacaciones{counts.vacations ? ` (${counts.vacations})` : ""}
        </button>
      </div>
      <div hidden={tab !== "permits"}>{permits}</div>
      <div hidden={tab !== "vacations"}>{vacations}</div>
    </>
  );
}
