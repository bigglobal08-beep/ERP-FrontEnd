"use client";

import { Eye, Inbox } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { modalError } from "@/components/ui/modal/modal";
import { daysText, vacationWhen, type IVacation } from "@/lib/adminEmployees/vacations";
import type { ActionResponse } from "@/lib/definitions";
import { IncidenceStatusBadge } from "./PermitDetail";
import { dropOpenParam } from "./PermitFilters";
import { VacationActionButtons, VacationActionDialogs, type VacationAction } from "./VacationActions";
import VacationDetail from "./VacationDetail";
import useMissingSignature from "./useMissingSignature";

/** Pestaña Vacaciones de Por firmar: las de otros que la persona puede firmar ahora (como líder o RH). */
export default function VacationsToSign({
  vacations,
  error,
  timeZone,
  opened,
  openError,
}: {
  vacations: IVacation[];
  error: string | null;
  timeZone: string;
  // Vacaciones que se abrieron desde la campana (?ref=vacation&open=id); pueden ya no estar en la bandeja
  opened: IVacation | null;
  openError: string | null;
}) {
  const router = useRouter();
  const missingSignature = useMissingSignature();
  // Las que ya se firmaron, rechazaron o eliminaron salen de la bandeja
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<IVacation | null>(opened);
  const [action, setAction] = useState<VacationAction | null>(null);

  useEffect(() => {
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const rows = vacations.filter((vacation) => !done.includes(vacation.id));

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  const onDone = ({ vacation }: VacationAction) => {
    setDone((list) => [...list, vacation.id]);
    if (open?.id === vacation.id) close();
  };

  // 409 "Alguien más firmó o cambió las vacaciones": se muestra y se recarga la bandeja
  const onFailure = async (res: ActionResponse<unknown>) => {
    if (await missingSignature(res)) return;
    await modalError(res.message);
    if (res.status === 409 || res.status === 404) {
      close();
      router.refresh();
    }
  };

  const signedBefore = (vacation: IVacation) =>
    vacation.signatures
      .filter((slot) => slot.status === "signed")
      .map((slot) => `${slot.label}: ${slot.signedBy?.name ?? "—"}`)
      .join(" · ");

  return (
    <>
      {error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {error}
        </div>
      ) : !rows.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-10 text-sm">
          <Inbox className="size-8" aria-hidden="true" />
          No tienes vacaciones por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((vacation) => (
            <li key={vacation.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      #{vacation.employee.employeeNumber} {vacation.employee.name}
                    </p>
                    <p className="text-base-content/60 text-xs">{vacation.department?.name ?? "Sin departamento"}</p>
                  </div>
                  <IncidenceStatusBadge status={vacation.status} />
                </div>
                <p className="text-sm">
                  {vacationWhen(vacation)} <span className="text-base-content/60">· {daysText(vacation.days)}</span>
                  {vacation.advanceDays > 0 && (
                    <span className="badge badge-soft badge-warning badge-xs ml-1 whitespace-nowrap">Adelantados: {vacation.advanceDays}</span>
                  )}
                </p>
                {vacation.reason && <p className="text-base-content/80 text-sm break-words">{vacation.reason}</p>}
                {signedBefore(vacation) && <p className="text-base-content/60 text-xs break-words">Firmó: {signedBefore(vacation)}</p>}
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(vacation)}>
                    <Eye className="size-3.5" aria-hidden="true" />
                    Ver
                  </button>
                  <VacationActionButtons vacation={vacation} size="btn-xs" deleteWithReject={false} onAction={setAction} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <VacationDetail
          key={open.id}
          vacation={open}
          timeZone={timeZone}
          own={false}
          onClose={close}
          actions={
            open.canSign || open.canReject || open.canDelete ? (
              <VacationActionButtons vacation={open} size="btn-sm" deleteWithReject={false} onAction={setAction} />
            ) : undefined
          }
        />
      )}
      <VacationActionDialogs action={action} deleteReasonRequired onDone={onDone} onFailure={onFailure} onClose={() => setAction(null)} />
    </>
  );
}
