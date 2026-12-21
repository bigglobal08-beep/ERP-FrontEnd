"use client";

import { LogIn, LogOut, UsersRound } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ListSearch from "@/components/ui/list/ListSearch";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { VISITOR_TABS, visitTimeText, type IVisitor, type VisitorStatus } from "@/lib/adminEmployees/visitors";
import { VisitorDetailDialog, VisitorEntryDialog, VisitorExitDialog } from "./VisitorDialogs";

/** Cambia filtros de la URL; cualquiera regresa a la primera página. */
function useUpdateFilters() {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };
}

function StatusTabs({ status }: { status: VisitorStatus | null }) {
  const update = useUpdateFilters();
  return (
    <div role="tablist" className="tabs tabs-border mb-3 overflow-x-auto">
      {VISITOR_TABS.map((tab) => (
        <button
          key={tab.label}
          type="button"
          role="tab"
          aria-selected={status === tab.value}
          className={`tab whitespace-nowrap ${status === tab.value ? "tab-active" : ""}`}
          onClick={() => update({ status: tab.value ?? "" })}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Buscador (primero) y rango de fechas de entrada. Sin rango (dates=all) se ven todas las fechas. */
function Filters({ from, to }: { from: string; to: string }) {
  const update = useUpdateFilters();
  // Cambiar una fecha regresa al rango (quita dates=all) y conserva la otra
  const setDate = (key: "from" | "to", value: string) =>
    update({ [key]: value, dates: "", ...(key === "from" ? { to } : { from }) });
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <ListSearch placeholder="Buscar por nombre o empresa..." />
      <label className="flex flex-col gap-1 text-xs">
        Entrada desde
        <input
          type="date"
          className="input input-sm w-40"
          value={from}
          max={to || undefined}
          onChange={(event) => setDate("from", event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Hasta
        <input
          type="date"
          className="input input-sm w-40"
          value={to}
          min={from || undefined}
          onChange={(event) => setDate("to", event.target.value)}
        />
      </label>
      {(from || to) && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => update({ dates: "all", from: "", to: "" })}>
          Todas las fechas
        </button>
      )}
    </div>
  );
}

/** Recepción: quién entra y sale, con su firma. Clic en el renglón abre el detalle con las firmas. */
export default function VisitorsScreen({
  visitors,
  total,
  page,
  limit,
  inside,
  error,
  status,
  from,
  to,
  timeZone,
  canCreate,
  canExit,
}: {
  visitors: IVisitor[];
  total: number;
  page: number;
  limit: number;
  inside: number | null;
  error: string | null;
  status: VisitorStatus | null;
  from: string;
  to: string;
  timeZone: string;
  canCreate: boolean;
  canExit: boolean;
}) {
  const router = useRouter();
  const update = useUpdateFilters();
  const [creating, setCreating] = useState(false);
  const [leaving, setLeaving] = useState<IVisitor | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const refresh = () => router.refresh();

  return (
    <PendingNavigationRoot>
      <PageTitle title="Visitantes">
        {inside !== null && (
          // Lleva a todos los que siguen dentro, sin importar el día en que entraron
          <button
            type="button"
            className="btn btn-sm btn-soft btn-success"
            onClick={() => update({ status: "inside", dates: "all", from: "", to: "" })}
          >
            <UsersRound className="size-4" aria-hidden="true" />
            Dentro ahora: <span className="tabular-nums">{inside}</span>
          </button>
        )}
        {canCreate && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setCreating(true)}>
            <LogIn className="size-4" aria-hidden="true" />
            Registrar entrada
          </button>
        )}
      </PageTitle>
      <StatusTabs status={status} />
      <Filters from={from} to={to} />

      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !visitors.length ? (
          <StateMessage message="No hay visitas con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Empresa</th>
                    <th>Motivo</th>
                    <th>Visita a</th>
                    <th>Entrada</th>
                    <th>Salida</th>
                    {canExit && <th className="w-0" />}
                  </tr>
                </thead>
                <tbody>
                  {visitors.map((visitor) => (
                    <tr key={visitor.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setDetailId(visitor.id)}>
                      <td>
                        <button
                          type="button"
                          className="link link-hover text-left font-medium"
                          onClick={() => setDetailId(visitor.id)}
                        >
                          {visitor.name}
                        </button>
                      </td>
                      <td>{visitor.company}</td>
                      <td className="max-w-64 min-w-40 text-sm">
                        <span className="line-clamp-2 break-words">{visitor.reason}</span>
                      </td>
                      <td className="min-w-32">{visitor.host ? `#${visitor.host.employeeNumber} ${visitor.host.name}` : "—"}</td>
                      <td className="whitespace-nowrap tabular-nums">{visitTimeText(visitor.entryAt, timeZone)}</td>
                      <td className="whitespace-nowrap tabular-nums">
                        {visitor.status === "inside" ? (
                          <span className="badge badge-soft badge-success badge-sm">Dentro</span>
                        ) : (
                          visitTimeText(visitor.exitAt, timeZone)
                        )}
                      </td>
                      {canExit && (
                        <td className="text-right">
                          {visitor.status === "inside" && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs whitespace-nowrap"
                              onClick={(event) => {
                                event.stopPropagation();
                                setLeaving(visitor);
                              }}
                            >
                              <LogOut className="size-3.5" aria-hidden="true" />
                              Registrar salida
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {creating && <VisitorEntryDialog onClose={() => setCreating(false)} onSaved={refresh} />}
      {leaving && <VisitorExitDialog visitor={leaving} timeZone={timeZone} onClose={() => setLeaving(null)} onSaved={refresh} />}
      {detailId && <VisitorDetailDialog visitorId={detailId} timeZone={timeZone} onClose={() => setDetailId(null)} />}
    </PendingNavigationRoot>
  );
}
