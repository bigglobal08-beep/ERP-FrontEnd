"use client";

import { History, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fetchWageHistory } from "@/app/actions/wages-actions";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  formatWage,
  formatWageDifference,
  WAGE_SOURCE_BADGE,
  WAGE_SOURCE_LABELS,
  wageModeText,
  type IWageChange,
} from "@/lib/adminEmployees/wages";

const PAGE_SIZE = 20;

export const WageSourceBadge = ({ source }: { source: IWageChange["source"] }) => (
  <span className={`badge badge-soft badge-sm whitespace-nowrap ${WAGE_SOURCE_BADGE[source]}`}>{WAGE_SOURCE_LABELS[source]}</span>
);

/** "$400.00 → $420.00"; sin dato, "Sin capturar". */
export const WageBeforeAfter = ({ before, after }: { before: number | null; after: number | null }) => (
  <span className="tabular-nums whitespace-nowrap">
    {before == null ? <span className="text-base-content/60">Sin capturar</span> : formatWage(before)}
    {" → "}
    {after == null ? <span className="text-base-content/60">Sin capturar</span> : formatWage(after)}
  </span>
);

export const WageDifference = ({ value }: { value: number | null }) =>
  value == null ? (
    <span className="text-base-content/60">—</span>
  ) : (
    <span
      className={`tabular-nums whitespace-nowrap ${value > 0 ? "text-success" : value < 0 ? "text-error" : "text-base-content/60"}`}
    >
      {formatWageDifference(value)}
    </span>
  );

/**
 * Historial del salario diario de un empleado en un panel lateral (del más reciente al más viejo). El proyecto no
 * tenía drawer: es un <dialog> de daisyUI pegado a la derecha (modal-end), así se cierra con Escape como los demás.
 */
export default function WageHistoryPanel({
  employeeId,
  employeeName,
  timeZone,
  onClose,
}: {
  employeeId: string;
  employeeName: string;
  timeZone: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [changes, setChanges] = useState<IWageChange[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const res = await fetchWageHistory({ employeeId, page: 1, limit: PAGE_SIZE });
      if (!alive) return;
      if (res.success) {
        setChanges(res.data ?? []);
        setTotal(res.total ?? 0);
      } else setError(res.message);
    };
    void load();
    return () => {
      alive = false;
    };
  }, [employeeId]);

  // Las siguientes páginas se agregan abajo
  const loadMore = async () => {
    setLoadingMore(true);
    const res = await fetchWageHistory({ employeeId, page: page + 1, limit: PAGE_SIZE });
    setLoadingMore(false);
    if (!res.success) return setError(res.message);
    setChanges((current) => [...(current ?? []), ...(res.data ?? [])]);
    setPage(page + 1);
  };

  return (
    <dialog ref={ref} className="modal modal-end" aria-label={`Historial de salario de ${employeeName}`} onClose={onClose}>
      <div className="modal-box flex h-full max-h-none w-full max-w-md flex-col rounded-none p-0">
        <div className="border-base-200 flex items-start justify-between gap-2 border-b p-4">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <History className="size-5" aria-hidden="true" />
              Historial de salario
            </h3>
            <p className="text-base-content/70 truncate text-sm">{employeeName}</p>
          </div>
          <button type="button" aria-label="Cerrar" className="btn btn-ghost btn-sm btn-circle" onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {error ? (
            <StateMessage variant="error" message={error} />
          ) : !changes ? (
            <div className="flex justify-center p-6">
              <span className="loading loading-spinner" aria-label="Cargando historial" />
            </div>
          ) : !changes.length ? (
            <StateMessage message="Todavía no hay cambios de salario registrados." />
          ) : (
            <>
              <ul className="flex flex-col gap-3">
                {changes.map((change) => {
                  const how = wageModeText(change.mode, change.value);
                  return (
                    <li key={change.id} className="border-base-200 rounded-box border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-base-content/70 tabular-nums">{formatDateTimeIn(change.at, timeZone)}</span>
                        <WageSourceBadge source={change.source} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <WageBeforeAfter before={change.before} after={change.after} />
                        <WageDifference value={change.difference} />
                      </div>
                      {change.reason && <p className="mt-1 break-words">{change.reason}</p>}
                      <p className="text-base-content/60 mt-1 text-xs">
                        {[how, `Por ${change.by.name}`].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  );
                })}
              </ul>
              {changes.length < total && (
                <div className="mt-3 flex justify-center">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={loadingMore} onClick={loadMore}>
                    {loadingMore && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
                    Ver más
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">Cerrar</button>
      </form>
    </dialog>
  );
}

/** Enlace "Ver historial" (ej. junto al salario diario en el expediente) que abre el panel. */
export function WageHistoryButton({
  employeeId,
  employeeName,
  timeZone,
  label = "Ver historial",
}: {
  employeeId: string;
  employeeName: string;
  timeZone: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="link link-primary inline-flex items-center gap-1 text-sm" onClick={() => setOpen(true)}>
        <History className="size-3.5" aria-hidden="true" />
        {label}
      </button>
      {open && (
        <WageHistoryPanel
          employeeId={employeeId}
          employeeName={employeeName}
          timeZone={timeZone}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
