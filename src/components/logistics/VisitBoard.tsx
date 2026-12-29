"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import BoardColumns from "@/components/ui/board/BoardColumns";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import type { ILogisticsOptions, IVisitBoard, VisitColumn, VisitOperations } from "@/lib/logistics/interface";
import { addDays, LOGISTICS_PATH, todayMx } from "@/lib/logistics/routes";
import VisitCard from "./VisitCard";
import VisitDialogs, { type VisitDialog } from "./VisitDialogs";

const COLUMNS: Record<VisitColumn, { title: string; empty: string }> = {
  pending: { title: "Por programar", empty: "Nada por programar." },
  scheduled: { title: "Programadas", empty: "Sin visitas para este día." },
  on_route: { title: "En ruta", empty: "Nadie en ruta." },
  done: { title: "Realizadas", empty: "Ninguna este día." },
};
const REFRESH_MS = 60_000;

/** Tablero del día. Se actualiza solo cada minuto mientras la pestaña está a la vista y no hay un diálogo abierto. */
export default function VisitBoard({
  board,
  can,
  options,
  branches,
  branchId,
}: {
  board: IVisitBoard;
  can: VisitOperations;
  options: ILogisticsOptions;
  branches: { id: string; name: string }[];
  branchId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { navigate } = usePendingNavigation();
  const [dialog, setDialog] = useState<VisitDialog>(null);
  const busy = dialog !== null;
  useEffect(() => {
    if (busy) return;
    const timer = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [busy, router]);

  const go = (day: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (!day || day === todayMx()) params.delete("date");
    else params.set("date", day);
    navigate(`${pathname}?${params.toString()}`);
  };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="join">
          <button type="button" className="btn btn-sm join-item px-2" aria-label="Día anterior" onClick={() => go(addDays(board.date, -1))}>
            <ChevronLeft className="size-4" />
          </button>
          <input type="date" aria-label="Día del tablero" className="input input-sm join-item w-36" value={board.date} onChange={(event) => event.target.value && go(event.target.value)} />
          <button type="button" className="btn btn-sm join-item px-2" aria-label="Día siguiente" onClick={() => go(addDays(board.date, 1))}>
            <ChevronRight className="size-4" />
          </button>
        </div>
        {board.date !== todayMx() && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => go("")}>
            Hoy
          </button>
        )}
        {can.create && (
          <button type="button" className="btn btn-primary btn-sm ml-auto" onClick={() => setDialog({ action: "create" })}>
            <Plus className="size-4" aria-hidden="true" /> Solicitar visita
          </button>
        )}
      </div>
      <BoardColumns
        columns={board.columns.map(({ key, total, visits }) => ({
          key,
          ...COLUMNS[key],
          total,
          cards: visits.map((visit) => <VisitCard key={visit.id} visit={visit} can={can} onAction={(action) => setDialog({ action, visit })} />),
          footer:
            total > visits.length ? (
              <Link href={`${LOGISTICS_PATH}?tab=list${key === "pending" ? "" : `&status=${key}`}`} className="link py-1 text-center text-xs">
                Se muestran {visits.length} de {total}. Ver la lista
              </Link>
            ) : undefined,
        }))}
      />
      <VisitDialogs dialog={dialog} options={options} branches={branches} branchId={branchId} onClose={() => setDialog(null)} />
    </>
  );
}
