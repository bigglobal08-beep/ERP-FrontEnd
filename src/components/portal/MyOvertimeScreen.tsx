"use client";

import { Eye, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { findMyOvertime } from "@/app/actions/portal-actions";
import Pagination from "@/components/ui/list/Pagination";
import { modalError } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { hoursText, type IOvertime } from "@/lib/adminEmployees/overtime";
import type { IIncidencePerson } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { OvertimeActionButtons, OvertimeActionDialogs, type OvertimeAction } from "./OvertimeActions";
import OvertimeDetail, { capturedByText, OvertimePeriod } from "./OvertimeDetail";
import OvertimeRequestDialog from "./OvertimeRequestDialog";
import { IncidenceStatusBadge } from "./PermitDetail";
import { dropOpenParam } from "./PermitFilters";
import useMissingSignature from "./useMissingSignature";
import VacationFilters from "./VacationFilters";

/** Mis horas extras: la lista con filtros, "Capturar horas extras" y el detalle con firmas y acciones. Sin dinero. */
export default function MyOvertimeScreen({
  overtime,
  total,
  page,
  limit,
  error,
  team,
  timeZone,
  opened,
  openError,
}: {
  overtime: IOvertime[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  team: IIncidencePerson[];
  timeZone: string;
  // Horas extras que se abrieron desde la campana (?open=id)
  opened: IOvertime | null;
  openError: string | null;
}) {
  const router = useRouter();
  const missingSignature = useMissingSignature();
  // Lo que responde el back en cada acción reemplaza el renglón (gana la versión más reciente)
  const [updated, setUpdated] = useState<Record<string, IOvertime>>({});
  const [open, setOpen] = useState<IOvertime | null>(opened);
  const [requesting, setRequesting] = useState(false);
  const [action, setAction] = useState<OvertimeAction | null>(null);

  useEffect(() => {
    // Las horas extras de la campana ya no existen o ya no las puede ver (404)
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const latest = (item: IOvertime) => {
    const local = updated[item.id];
    return local && local.updatedAt >= item.updatedAt ? local : item;
  };
  const rows = overtime.map(latest);
  const current = open ? latest(open) : null;

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  const onDone = ({ overtime: item, kind }: OvertimeAction, res: ActionResponse<unknown>) => {
    if (kind === "delete") {
      if (open?.id === item.id) close();
      router.refresh();
    } else if (res.data && typeof res.data === "object" && "id" in res.data) {
      const data = res.data as IOvertime;
      setUpdated((map) => ({ ...map, [data.id]: data }));
    }
  };

  // 409 (ya las firmaron, cambiaron...): se muestra y se vuelven a pedir
  const onFailure = async (res: ActionResponse<unknown>) => {
    if (await missingSignature(res)) return;
    await modalError(res.message);
    if (res.status !== 409 || !action) return;
    const fresh = await findMyOvertime(action.overtime.id);
    if (fresh.success && fresh.data) {
      const data = fresh.data;
      setUpdated((map) => ({ ...map, [data.id]: data }));
    }
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Mis horas extras">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setRequesting(true)}>
          <Plus className="size-4" aria-hidden="true" />
          Capturar horas extras
        </button>
      </PageTitle>
      <VacationFilters />

      <PendingSwap skeleton={<TableSkeleton columns={8} rows={6} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No tienes horas extras con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th className="text-right">Horas</th>
                    <th>Motivo</th>
                    <th>Capturó</th>
                    <th>Periodo</th>
                    <th>Estado</th>
                    <th className="whitespace-nowrap">Dobles / Triples</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(item)}>
                      <td className="whitespace-nowrap">{formatShortDate(item.date)}</td>
                      <td className="text-right tabular-nums">{hoursText(item.hours)}</td>
                      <td className="max-w-60 truncate" title={item.reason}>
                        {item.reason}
                      </td>
                      <td className="whitespace-nowrap">{capturedByText(item, true)}</td>
                      <td>
                        <OvertimePeriod overtime={item} />
                      </td>
                      <td>
                        <span className="inline-flex flex-wrap gap-1">
                          <IncidenceStatusBadge status={item.status} />
                          {item.canSign === "employee" && (
                            <span className="badge badge-soft badge-primary badge-sm whitespace-nowrap">Por firmar</span>
                          )}
                        </span>
                      </td>
                      <td className="tabular-nums whitespace-nowrap">
                        {item.validation ? `${hoursText(item.validation.doubleHours)} / ${hoursText(item.validation.tripleHours)}` : "—"}
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpen(item);
                            }}
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            Ver
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {current && (
        <OvertimeDetail
          key={current.id}
          overtime={current}
          timeZone={timeZone}
          own
          onClose={close}
          actions={
            current.canSign || current.canReject || current.canDelete ? (
              <OvertimeActionButtons overtime={current} own size="btn-sm" onAction={setAction} />
            ) : undefined
          }
        />
      )}
      {requesting && <OvertimeRequestDialog team={team} onCreated={() => router.refresh()} onClose={() => setRequesting(false)} />}
      <OvertimeActionDialogs
        action={action}
        deleteReasonRequired={false}
        onDone={onDone}
        onFailure={onFailure}
        onClose={() => setAction(null)}
      />
    </PendingNavigationRoot>
  );
}
