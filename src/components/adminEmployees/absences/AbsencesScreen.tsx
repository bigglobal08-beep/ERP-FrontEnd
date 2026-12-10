"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import InfoTip from "@/components/ui/form/InfoTip";
import { PendingNavigationRoot, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { ABSENCES_INFO } from "@/lib/adminEmployees/absences";
import AbsenceRunsTab from "./AbsenceRunsTab";
import AbsencesTab from "./AbsencesTab";

export type AbsencesTabId = "absences" | "runs";

function Tabs({ tab }: { tab: AbsencesTabId }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  return (
    <FormTabs
      tabs={[
        { id: "absences", label: "Faltas" },
        { id: "runs", label: "Proceso" },
      ]}
      value={tab}
      // Cada pestaña pide sus datos y tiene sus filtros: se navega sin los de la otra
      onChange={(id) => navigate(id === "runs" ? `${pathname}?tab=runs` : pathname)}
    />
  );
}

/** Faltas generadas por el proceso diario y, en otra pestaña, la bitácora del proceso (misma sección de permisos). */
export default function AbsencesScreen({
  tab,
  absences,
  runs,
}: {
  tab: AbsencesTabId;
  absences?: ComponentProps<typeof AbsencesTab>;
  runs?: ComponentProps<typeof AbsenceRunsTab>;
}) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Faltas">
        <InfoTip text={ABSENCES_INFO} position="bottom" />
      </PageTitle>
      <Tabs tab={tab} />
      {tab === "absences" && absences && <AbsencesTab {...absences} />}
      {tab === "runs" && runs && <AbsenceRunsTab {...runs} />}
    </PendingNavigationRoot>
  );
}
