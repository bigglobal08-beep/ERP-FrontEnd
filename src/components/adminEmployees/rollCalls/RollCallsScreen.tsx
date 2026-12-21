"use client";

import { ArrowRight, Siren } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fetchRollCalls, startRollCall } from "@/app/actions/visitors-actions";
import Pagination from "@/components/ui/list/Pagination";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { rollCallHref, rollCallPdfHref } from "@/lib/adminEmployees/routes";
import { ROLL_CALL_STATUS, ROLL_CALL_TYPE_LABELS, type IRollCall } from "@/lib/adminEmployees/visitors";
import type { StartRollCallSchemaType } from "@/schemas/visitor.schema";
import { PdfButton } from "../absenceActs/ActParts";
import { RollCallTypeDialog } from "./RollCallDialogs";

/** Banner del abierto (o botón para iniciar) y el historial. */
export default function RollCallsScreen({
  rollCalls,
  total,
  page,
  limit,
  openId,
  error,
  timeZone,
  canCreate,
}: {
  rollCalls: IRollCall[];
  total: number;
  page: number;
  limit: number;
  openId: string | null;
  error: string | null;
  timeZone: string;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const open = (id: string) => router.push(rollCallHref(id));

  const start = async (values: StartRollCallSchemaType) => {
    if (!(await modalConfirm("Se tomará la lista de quién está dentro en este momento. ¿Iniciar el pase de lista?")))
      return false;
    const res = await withLoading(startRollCall(values), "Tomando la lista...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      // 409: ya hay uno abierto; se lleva a ese
      if (res.status === 409) {
        setStarting(false);
        const current = await fetchRollCalls({ limit: 1 });
        const id = current.dataExtra?.openId;
        if (typeof id === "string" && id) open(id);
        else router.refresh();
        return;
      }
      return false;
    }
    setStarting(false);
    open(res.data.id);
    await modalSuccess(res.message);
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Pase de lista de emergencia" />

      {openId ? (
        <div role="alert" className="alert alert-error mb-4 flex flex-wrap justify-between">
          <span className="flex items-center gap-2 font-semibold">
            <Siren className="size-5" aria-hidden="true" />
            Pase de lista en curso
          </span>
          <button type="button" className="btn btn-sm" onClick={() => open(openId)}>
            Continuar
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        canCreate && (
          <button type="button" className="btn btn-error btn-lg mb-4 w-full sm:w-auto" onClick={() => setStarting(true)}>
            <Siren className="size-6" aria-hidden="true" />
            Iniciar pase de lista
          </button>
        )
      )}

      <h2 className="mb-2 font-semibold">Historial</h2>
      <PendingSwap skeleton={<TableSkeleton columns={6} rows={6} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rollCalls.length ? (
          <StateMessage message="Aún no hay pases de lista." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Tipo</th>
                    <th>Inició</th>
                    <th>Presentes</th>
                    <th>Estado</th>
                    <th className="w-0" />
                  </tr>
                </thead>
                <tbody>
                  {rollCalls.map((rollCall) => {
                    const status = ROLL_CALL_STATUS[rollCall.status] ?? { label: rollCall.status, badge: "badge-ghost" };
                    return (
                      <tr key={rollCall.id} className="hover:bg-base-200 cursor-pointer" onClick={() => open(rollCall.id)}>
                        <td className="whitespace-nowrap">
                          <button type="button" className="link link-hover text-left" onClick={() => open(rollCall.id)}>
                            {formatDateTimeIn(rollCall.startedAt, timeZone)}
                          </button>
                        </td>
                        <td>{ROLL_CALL_TYPE_LABELS[rollCall.type] ?? rollCall.type}</td>
                        <td>{rollCall.startedBy.name || "—"}</td>
                        <td className="whitespace-nowrap tabular-nums">
                          {rollCall.summary.checked} de {rollCall.summary.total}
                          {rollCall.summary.missing > 0 && (
                            <span className="text-error block text-xs">{rollCall.summary.missing} sin localizar</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-soft badge-sm whitespace-nowrap ${status.badge}`}>{status.label}</span>
                        </td>
                        {/* Los botones de PDF no abren el detalle */}
                        <td className="whitespace-nowrap" onClick={(event) => event.stopPropagation()}>
                          <PdfButton href={rollCallPdfHref(rollCall.id, true)} label="En blanco" />
                          <PdfButton href={rollCallPdfHref(rollCall.id)} label="Imprimir" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {starting && <RollCallTypeDialog onClose={() => setStarting(false)} onSubmit={start} />}
    </PendingNavigationRoot>
  );
}
