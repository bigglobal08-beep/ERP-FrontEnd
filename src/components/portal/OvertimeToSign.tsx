"use client";

import { Eye, Inbox } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { modalError } from "@/components/ui/modal/modal";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { CAPTURED_BY_LEADER_TAG, hoursText, type IOvertime } from "@/lib/adminEmployees/overtime";
import type { ActionResponse } from "@/lib/definitions";
import { OvertimeActionButtons, OvertimeActionDialogs, type OvertimeAction } from "./OvertimeActions";
import OvertimeDetail, { OvertimeWarnings } from "./OvertimeDetail";
import { IncidenceStatusBadge } from "./PermitDetail";
import { dropOpenParam } from "./PermitFilters";
import useMissingSignature from "./useMissingSignature";

// Las suyas que capturó su líder: le toca la casilla del empleado
const isOwn = (overtime: IOvertime) => overtime.canSign === "employee";

/**
 * Pestaña Horas extras de Por firmar: arriba las propias que capturó su líder ("Te las capturó tu líder"); después
 * las de otros que puede firmar como líder, Dirección o RH.
 */
export default function OvertimeToSign({
  overtime,
  error,
  timeZone,
  opened,
  openError,
}: {
  overtime: IOvertime[];
  error: string | null;
  timeZone: string;
  // Horas extras que se abrieron desde la campana (?ref=overtime&open=id); pueden ya no estar en la bandeja
  opened: IOvertime | null;
  openError: string | null;
}) {
  const router = useRouter();
  const missingSignature = useMissingSignature();
  // Las que ya se firmaron, rechazaron o eliminaron salen de la bandeja
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<IOvertime | null>(opened);
  const [action, setAction] = useState<OvertimeAction | null>(null);

  useEffect(() => {
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const pending = overtime.filter((item) => !done.includes(item.id));
  const rows = [...pending.filter(isOwn), ...pending.filter((item) => !isOwn(item))];

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  const onDone = ({ overtime: item }: OvertimeAction) => {
    setDone((list) => [...list, item.id]);
    if (open?.id === item.id) close();
  };

  // 409 "Alguien más firmó o cambió las horas extras": se muestra y se recarga la bandeja
  const onFailure = async (res: ActionResponse<unknown>) => {
    if (await missingSignature(res)) return;
    await modalError(res.message);
    if (res.status === 409 || res.status === 404) {
      close();
      router.refresh();
    }
  };

  const signedBefore = (item: IOvertime) =>
    item.signatures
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
          No tienes horas extras por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((item) => (
            <li key={item.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      #{item.employee.employeeNumber} {item.employee.name}
                    </p>
                    <p className="text-base-content/60 text-xs">{item.department?.name ?? "Sin departamento"}</p>
                  </div>
                  <span className="inline-flex flex-wrap justify-end gap-1">
                    {isOwn(item) && <span className="badge badge-soft badge-primary badge-sm whitespace-nowrap">{CAPTURED_BY_LEADER_TAG}</span>}
                    <IncidenceStatusBadge status={item.status} />
                  </span>
                </div>
                <p className="text-sm">
                  {formatShortDate(item.date)} <span className="text-base-content/60">· {hoursText(item.hours)}</span>
                  <span className="text-base-content/60"> · Semana: {hoursText(item.weekHours)}</span>
                </p>
                <p className="text-base-content/80 text-sm break-words">{item.reason}</p>
                <OvertimeWarnings overtime={item} />
                {signedBefore(item) && <p className="text-base-content/60 text-xs break-words">Firmó: {signedBefore(item)}</p>}
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(item)}>
                    <Eye className="size-3.5" aria-hidden="true" />
                    Ver
                  </button>
                  <OvertimeActionButtons overtime={item} own={isOwn(item)} size="btn-xs" deleteWithReject={false} onAction={setAction} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <OvertimeDetail
          key={open.id}
          overtime={open}
          timeZone={timeZone}
          own={isOwn(open)}
          onClose={close}
          actions={
            open.canSign || open.canReject || open.canDelete ? (
              <OvertimeActionButtons overtime={open} own={isOwn(open)} size="btn-sm" deleteWithReject={false} onAction={setAction} />
            ) : undefined
          }
        />
      )}
      <OvertimeActionDialogs action={action} deleteReasonRequired onDone={onDone} onFailure={onFailure} onClose={() => setAction(null)} />
    </>
  );
}
