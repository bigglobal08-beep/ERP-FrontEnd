"use client";

import { Ban, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { voidCheck } from "@/app/actions/attendance-actions";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import InfoTip from "@/components/ui/form/InfoTip";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  CHECK_TYPE_LABELS,
  checkStatusLabel,
  formatTimeIn,
  TONE_BADGE,
  type IAttendanceDay,
  type ICheckView,
} from "@/lib/adminEmployees/attendance";
import { formatShortDate, timezoneShortLabel } from "@/lib/adminEmployees/interface";
import { reasonSchema, type ReasonSchemaType } from "@/schemas/attendance.schema";
import ManualCheckDialog from "./ManualCheckDialog";

/** "Hora de Cancún" si el día se calculó en otra zona que la de la empresa. */
export function DayZoneChip({ day, companyTimeZone }: { day: Pick<IAttendanceDay, "timezone">; companyTimeZone: string }) {
  if (!day.timezone || day.timezone === companyTimeZone) return null;
  return (
    <span className="badge badge-ghost badge-xs ml-1 gap-1 whitespace-nowrap align-middle">
      Hora de {timezoneShortLabel(day.timezone)}
      <InfoTip text="Las horas de este día están en la zona de la sucursal del empleado" />
    </span>
  );
}

export function CheckStatusBadge({ check }: { check: ICheckView }) {
  const status = checkStatusLabel(check);
  if (!status) return null;
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${TONE_BADGE[status.tone]}`}>{status.label}</span>;
}

// De dónde vino la checada
function CheckSource({ check }: { check: ICheckView }) {
  if (check.source === "manual") return <>Manual{check.note ? ` (${check.note})` : ""}</>;
  if (check.source === "approved") return <>Validada por RH{check.note ? ` (${check.note})` : ""}</>;
  return <>Tablet {check.checker?.name ?? ""}</>;
}

/** Motivo de la anulación: el día vuelve a clasificarse con la respuesta. */
function VoidDialog({
  day,
  check,
  timeZone,
  onClose,
  onDone,
}: {
  day: IAttendanceDay;
  check: ICheckView;
  timeZone: string;
  onClose: () => void;
  onDone: (day: IAttendanceDay) => void;
}) {
  const methods = useZodForm(reasonSchema, { defaultValues: { reason: "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async ({ reason }: ReasonSchemaType) => {
    const res = await withLoading(voidCheck(day.id, check.id, reason), "Anulando checada...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    onDone(res.data);
    onClose();
  };

  return (
    <FormDialog title={`Anular la checada de las ${formatTimeIn(check.timestamp, timeZone)}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="mb-2 text-sm">Deja de contar y el día se vuelve a clasificar.</p>
        <FieldTextarea<ReasonSchemaType> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        <button type="submit" className="btn btn-error btn-sm mt-2">Anular</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Todas las checadas del día en orden, con su origen y las marcas de sin conexión. */
export default function CheckDayPanel({
  day: initialDay,
  timeZone,
  canVoid,
  canAdd = false,
  onClose,
}: {
  day: IAttendanceDay;
  // Zona de la empresa; las horas del día van en la zona con que se calculó (day.timezone)
  timeZone: string;
  canVoid: boolean;
  // Puede agregar una checada manual a este día
  canAdd?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  // Se reemplaza con el día que responde el back al anular (ya reclasificado)
  const [day, setDay] = useState(initialDay);
  const [voiding, setVoiding] = useState<ICheckView | null>(null);
  const [adding, setAdding] = useState(false);
  const dayZone = day.timezone || timeZone;
  const checks = [...day.checks].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  return (
    <FormDialog title={`#${day.employee.employeeNumber} ${day.employee.name} · ${formatShortDate(day.date)}`} onClose={onClose} wide>
      {(canAdd || (day.timezone && day.timezone !== timeZone)) && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <DayZoneChip day={day} companyTimeZone={timeZone} />
          {canAdd && (
            <button type="button" className="btn btn-sm ml-auto" onClick={() => setAdding(true)}>
              <Plus className="size-4" />
              Agregar checada
            </button>
          )}
        </div>
      )}
      {!checks.length ? (
        <p className="text-base-content/60 text-sm">Sin checadas.</p>
      ) : (
        <ul className="divide-base-300 divide-y">
          {checks.map((check) => (
            <li key={check.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
              <div className={`min-w-0 flex-1 space-y-1 ${check.voided ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-lg font-semibold tabular-nums ${check.voided ? "line-through" : ""}`}>{formatTimeIn(check.timestamp, dayZone)}</span>
                  <span className={check.voided ? "line-through" : "font-medium"}>{CHECK_TYPE_LABELS[check.type]}</span>
                  {!check.voided && <CheckStatusBadge check={check} />}
                  {check.offline && <span className="badge badge-outline badge-sm">Sin conexión</span>}
                  {check.lateSync && <span className="badge badge-outline badge-sm">Se validó sola</span>}
                </div>
                {check.message && <p className={`text-sm ${check.voided ? "line-through" : ""}`}>{check.message}</p>}
                <p className="text-base-content/60 text-xs">
                  <CheckSource check={check} />
                </p>
                {check.voided && <p className="text-error text-xs">Anulada: {check.voided.reason}</p>}
              </div>
              {canVoid && !check.voided && (
                <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => setVoiding(check)}>
                  <Ban className="size-4" />
                  Anular
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {voiding && (
        <VoidDialog
          day={day}
          check={voiding}
          timeZone={dayZone}
          onClose={() => setVoiding(null)}
          onDone={(updated) => {
            setDay(updated);
            router.refresh();
          }}
        />
      )}
      {adding && (
        <ManualCheckDialog
          timeZone={dayZone}
          day={day}
          onClose={() => setAdding(false)}
          onDone={(updated) => {
            setAdding(false);
            setDay(updated);
            router.refresh();
          }}
        />
      )}
    </FormDialog>
  );
}
