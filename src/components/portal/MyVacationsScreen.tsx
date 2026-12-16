"use client";

import { Eye, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { findMyVacation } from "@/app/actions/portal-actions";
import Pagination from "@/components/ui/list/Pagination";
import { modalError } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { vacationWhen, type IVacation, type IVacationBalance } from "@/lib/adminEmployees/vacations";
import type { ActionResponse } from "@/lib/definitions";
import { IncidenceStatusBadge } from "./PermitDetail";
import { dropOpenParam } from "./PermitFilters";
import { VacationActionButtons, VacationActionDialogs, type VacationAction } from "./VacationActions";
import VacationBalanceCard from "./VacationBalance";
import VacationDetail from "./VacationDetail";
import VacationFilters from "./VacationFilters";
import VacationRequestDialog from "./VacationRequestDialog";
import useMissingSignature from "./useMissingSignature";

/** Mis vacaciones: tarjeta de saldo, la lista con filtros, "Pedir vacaciones" y el detalle con firmas y acciones. */
export default function MyVacationsScreen({
  vacations,
  total,
  page,
  limit,
  error,
  balance,
  balanceError,
  timeZone,
  opened,
  openError,
}: {
  vacations: IVacation[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  balance: IVacationBalance | null;
  balanceError: string | null;
  timeZone: string;
  // Vacaciones que se abrieron desde la campana (?open=id)
  opened: IVacation | null;
  openError: string | null;
}) {
  const router = useRouter();
  const missingSignature = useMissingSignature();
  // Lo que responde el back en cada acción reemplaza el renglón (gana la versión más reciente)
  const [updated, setUpdated] = useState<Record<string, IVacation>>({});
  const [open, setOpen] = useState<IVacation | null>(opened);
  const [requesting, setRequesting] = useState(false);
  const [action, setAction] = useState<VacationAction | null>(null);

  useEffect(() => {
    // Las vacaciones de la campana ya no existen o ya no las puede ver (404)
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const latest = (vacation: IVacation) => {
    const local = updated[vacation.id];
    return local && local.updatedAt >= vacation.updatedAt ? local : vacation;
  };
  const rows = vacations.map(latest);
  const current = open ? latest(open) : null;

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  // Pedir, eliminar o confirmar cambian el saldo: la vista server vuelve a pedir la lista y la tarjeta
  const onDone = ({ vacation, kind }: VacationAction, res: ActionResponse<unknown>) => {
    if (kind === "delete") {
      if (open?.id === vacation.id) close();
    } else if (res.data && typeof res.data === "object" && "id" in res.data) {
      const data = res.data as IVacation;
      setUpdated((map) => ({ ...map, [data.id]: data }));
    }
    router.refresh();
  };

  // 409 (ya las autorizaron, ya se confirmó...): se muestra y se vuelven a pedir
  const onFailure = async (res: ActionResponse<unknown>) => {
    if (await missingSignature(res)) return;
    await modalError(res.message);
    if (res.status !== 409 || !action) return;
    const fresh = await findMyVacation(action.vacation.id);
    if (fresh.success && fresh.data) {
      const data = fresh.data;
      setUpdated((map) => ({ ...map, [data.id]: data }));
    }
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Mis vacaciones">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setRequesting(true)}>
          <Plus className="size-4" aria-hidden="true" />
          Pedir vacaciones
        </button>
      </PageTitle>
      <VacationBalanceCard balance={balance} error={balanceError} />
      <VacationFilters />

      <PendingSwap skeleton={<TableSkeleton columns={5} rows={6} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No tienes vacaciones con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fechas</th>
                    <th className="text-right">Días</th>
                    <th>Regresa</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((vacation) => (
                    <tr key={vacation.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(vacation)}>
                      <td className="whitespace-nowrap">{vacationWhen(vacation)}</td>
                      <td className="text-right tabular-nums">{vacation.days}</td>
                      <td className="whitespace-nowrap">{formatShortDate(vacation.returnDate)}</td>
                      <td>
                        <span className="inline-flex flex-wrap gap-1">
                          <IncidenceStatusBadge status={vacation.status} />
                          {vacation.canConfirmEnjoyment && (
                            <span className="badge badge-soft badge-primary badge-sm whitespace-nowrap">Por confirmar</span>
                          )}
                        </span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpen(vacation);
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
        <VacationDetail
          key={current.id}
          vacation={current}
          timeZone={timeZone}
          own
          onClose={close}
          actions={
            current.canSign || current.canReject || current.canDelete || current.canConfirmEnjoyment ? (
              <VacationActionButtons vacation={current} size="btn-sm" onAction={setAction} />
            ) : undefined
          }
        />
      )}
      {requesting && <VacationRequestDialog onCreated={() => router.refresh()} onClose={() => setRequesting(false)} />}
      <VacationActionDialogs
        action={action}
        deleteReasonRequired={false}
        onDone={onDone}
        onFailure={onFailure}
        onClose={() => setAction(null)}
      />
    </PendingNavigationRoot>
  );
}
