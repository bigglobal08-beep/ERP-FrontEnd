"use client";

import { Check, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { approvePendingCheck, rejectPendingCheck } from "@/app/actions/attendance-actions";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import InfoTip from "@/components/ui/form/InfoTip";
import Pagination from "@/components/ui/list/Pagination";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, withLoading } from "@/components/ui/modal/modal";
import { PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ABSENCE_CANCELLED_TOAST,
  formatDateTimeIn,
  PENDING_REASON_LABELS,
  PENDING_STATUS_LABELS,
  type IPendingCheck,
  type PendingCheckStatus,
} from "@/lib/adminEmployees/attendance";
import { approveSchema, rejectSchema, type ApproveSchemaType } from "@/schemas/attendance.schema";

const STATUSES = Object.keys(PENDING_STATUS_LABELS) as PendingCheckStatus[];

// "N h tarde" (o minutos si no llega a una hora)
const lateText = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h tarde` : `${minutes} min tarde`);

/** Validar (notas opcionales) o Rechazar (motivo obligatorio). Un 409 = ya se revisó: se refresca la lista. */
function ReviewDialog({ check, mode, onClose }: { check: IPendingCheck; mode: "approve" | "reject"; onClose: () => void }) {
  const router = useRouter();
  const approve = mode === "approve";
  const methods = useZodForm(approve ? approveSchema : rejectSchema, { defaultValues: { notes: "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async ({ notes }: ApproveSchemaType) => {
    const res = await withLoading(
      approve ? approvePendingCheck(check.id, notes || null) : rejectPendingCheck(check.id, notes),
      approve ? "Validando checada..." : "Rechazando checada...",
    );
    if (!res.success) {
      if (res.status === 409) {
        onClose();
        await modalError(res.message);
        router.refresh();
        return;
      }
      await showError(res);
      return false;
    }
    onClose();
    toast.success(res.message);
    if (approve) toast(ABSENCE_CANCELLED_TOAST);
    router.refresh();
  };

  return (
    <FormDialog title={`${approve ? "Validar" : "Rechazar"} la checada de #${check.employee.employeeNumber} ${check.employee.name}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {approve ? (
          <>
            <p className="mb-2 text-sm">La checada se registra en su día. Si la prenómina ya se cerró, entra como extemporánea.</p>
            <FieldTextarea<ApproveSchemaType> name="notes" label="Notas" maxLength={250} />
          </>
        ) : (
          <FieldTextarea<ApproveSchemaType> name="notes" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        )}
        <button type="submit" className={`btn btn-sm mt-2 ${approve ? "btn-success" : "btn-error"}`}>
          {approve ? "Validar" : "Rechazar"}
        </button>
      </FormLayout>
    </FormDialog>
  );
}

/** Checadas que la tablet guardó sin internet y llegaron tarde. Las autoApproved son solo bitácora. */
export default function PendingChecksTab({
  checks,
  total,
  page,
  limit,
  status,
  error,
  timeZone,
  canReview,
}: {
  checks: IPendingCheck[];
  total: number;
  page: number;
  limit: number;
  status: PendingCheckStatus;
  error: string | null;
  timeZone: string;
  canReview: boolean;
}) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [review, setReview] = useState<{ check: IPendingCheck; mode: "approve" | "reject" } | null>(null);
  const withActions = canReview && status === "pending";
  const showReview = status === "approved" || status === "rejected";

  const changeStatus = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "pending") params.delete("status");
    else params.set("status", value);
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label="Filtrar por estado" className="select select-sm w-48" value={status} onChange={(event) => changeStatus(event.target.value)}>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {PENDING_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <InfoTip
          position="bottom"
          text="Checadas que la tablet guardó sin internet. Hasta 1 hora tarde cuentan normal; de 1 a 24 horas se validan solas, salvo que la prenómina esté cerrada. Las demás esperan a que las revises."
        />
      </div>

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={6} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !checks.length ? (
          <StateMessage message={status === "pending" ? "No hay checadas por validar." : "No hay checadas en esta lista."} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Checó</th>
                    <th>Llegó</th>
                    <th>Checador</th>
                    {status !== "autoApproved" && <th>Motivo</th>}
                    {showReview && <th>Revisión</th>}
                    {withActions && <th className="w-40" />}
                  </tr>
                </thead>
                <tbody>
                  {checks.map((check) => (
                    <tr key={check.id} className="hover:bg-base-200">
                      <td className="font-medium">
                        #{check.employee.employeeNumber} {check.employee.name}
                      </td>
                      <td className="whitespace-nowrap">{formatDateTimeIn(check.timestamp, timeZone)}</td>
                      <td className="whitespace-nowrap">
                        {formatDateTimeIn(check.receivedAt, timeZone)}
                        <p className="text-warning text-xs">{lateText(check.minutesLate)}</p>
                      </td>
                      <td>{check.checker?.name ?? "—"}</td>
                      {status !== "autoApproved" && <td className="text-sm">{check.reason ? PENDING_REASON_LABELS[check.reason] : "—"}</td>}
                      {showReview && (
                        <td className="text-sm">
                          {check.review ? (
                            <>
                              <span className="font-medium">{check.review.name}</span>
                              <span className="text-base-content/60"> · {formatDateTimeIn(check.review.at, timeZone)}</span>
                              {check.review.notes && <p className="text-base-content/70 text-xs">{check.review.notes}</p>}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                      {withActions && (
                        <td>
                          <div className="flex justify-end gap-1">
                            <button type="button" className="btn btn-success btn-xs" onClick={() => setReview({ check, mode: "approve" })}>
                              <Check className="size-3.5" />
                              Validar
                            </button>
                            <button type="button" className="btn btn-outline btn-error btn-xs" onClick={() => setReview({ check, mode: "reject" })}>
                              <X className="size-3.5" />
                              Rechazar
                            </button>
                          </div>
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

      {review && <ReviewDialog check={review.check} mode={review.mode} onClose={() => setReview(null)} />}
    </section>
  );
}
