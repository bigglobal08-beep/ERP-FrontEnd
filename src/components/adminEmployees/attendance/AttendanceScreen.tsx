"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ComponentProps } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import { PendingNavigationRoot, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import AttendanceTab from "./AttendanceTab";
import PendingChecksTab from "./PendingChecksTab";

export type AttendanceTabId = "checks" | "offline";

function Tabs({ tab, pendingCount }: { tab: AttendanceTabId; pendingCount: number | null }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  return (
    <FormTabs
      tabs={[
        { id: "checks", label: "Checadas" },
        { id: "offline", label: pendingCount ? `Sin conexión (${pendingCount})` : "Sin conexión" },
      ]}
      value={tab}
      // Cada pestaña pide sus datos y tiene sus filtros: se navega sin los de la otra
      onChange={(id) => navigate(id === "offline" ? `${pathname}?tab=offline` : pathname)}
    />
  );
}

/** Checadas por día y, en otra pestaña, las checadas sin conexión por validar (misma sección de permisos). */
export default function AttendanceScreen({
  tab,
  pendingCount,
  checks,
  offline,
}: {
  tab: AttendanceTabId;
  pendingCount: number | null;
  checks?: Omit<ComponentProps<typeof AttendanceTab>, "adding" | "onCloseAdd">;
  offline?: ComponentProps<typeof PendingChecksTab>;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <PendingNavigationRoot>
      <PageTitle title="Checadas">
        {tab === "checks" && checks?.canAdd && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Agregar checada
          </button>
        )}
      </PageTitle>
      <Tabs tab={tab} pendingCount={pendingCount} />
      {tab === "checks" && checks && <AttendanceTab {...checks} adding={adding} onCloseAdd={() => setAdding(false)} />}
      {tab === "offline" && offline && <PendingChecksTab {...offline} />}
    </PendingNavigationRoot>
  );
}
