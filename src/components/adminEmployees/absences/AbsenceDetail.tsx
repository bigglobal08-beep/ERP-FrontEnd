"use client";

import { Ban, Lock, RotateCcw, ShieldCheck, ShieldX } from "lucide-react";
import type { ReactNode } from "react";
import toast from "react-hot-toast";
import { cancelAbsence, findAbsence, justifyAbsence, restoreAbsence } from "@/app/actions/absences-actions";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ABSENCE_ACTION_LABELS,
  absenceKind,
  CHECK_CANCEL_TEXT,
  PERIOD_CLOSED_TEXT,
  PERMIT_CANCEL_TEXT,
  shiftText,
  type IAbsence,
} from "@/lib/adminEmployees/absences";
import { isOpenAct, JUSTIFY_BY_ACT_TEXT } from "@/lib/adminEmployees/absenceActs";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { PENALIZED_TEXT } from "@/lib/adminEmployees/penalties";
import { businessWeekday, formatShortDate } from "@/lib/adminEmployees/interface";
import { absenceReasonSchema, type AbsenceReasonSchemaType } from "@/schemas/absence.schema";

export type AbsenceActionKind = "justify" | "unjustify" | "cancel" | "restore";

const ACTIONS: Record<
  AbsenceActionKind,
  { title: string; button: string; buttonClass: string; text?: string; icon: typeof Ban; loading: string }
> = {
  justify: { title: "Justificar falta", button: "Justificar", buttonClass: "btn-warning", icon: ShieldCheck, loading: "Justificando falta..." },
  unjustify: {
    title: "Marcar como injustificada",
    button: "Marcar injustificada",
    buttonClass: "btn-neutral",
    icon: ShieldX,
    loading: "Guardando falta...",
  },
  cancel: {
    title: "Cancelar falta",
    button: "Cancelar falta",
    buttonClass: "btn-error",
    text: "La falta deja de contar. Queda en el historial y el proceso diario no la vuelve a crear.",
    icon: Ban,
    loading: "Cancelando falta...",
  },
  restore: {
    title: "Restaurar falta",
    button: "Restaurar",
    buttonClass: "btn-neutral",
    text: "La falta vuelve a contar.",
    icon: RotateCcw,
    loading: "Restaurando falta...",
  },
};

/**
 * Acciones que puede hacer el usuario con esa falta. Con la prenómina cerrada, ninguna. Restaurar solo las que
 * canceló RH: las canceladas por una checada vuelven si se anula la checada y se procesa el día, y las canceladas
 * por un permiso vuelven si se elimina el permiso (el back responde 409 a restaurarlas).
 */
export function absenceActions(absence: IAbsence, canJustify: boolean, canCancel: boolean): AbsenceActionKind[] {
  if (absence.periodClosed) return [];
  if (absence.status === "active") {
    return [
      ...(canJustify ? [absence.justified ? ("unjustify" as const) : ("justify" as const)] : []),
      ...(canCancel ? ["cancel" as const] : []),
    ];
  }
  return canCancel && absence.cancellation?.cause === "manual" ? ["restore"] : [];
}

/** Acciones visibles pero deshabilitadas, con su razón: con un acta abierta la falta se justifica con su determinación. */
export function blockedAbsenceActions(absence: IAbsence): Partial<Record<AbsenceActionKind, string>> {
  // En una penalización no se justifica ni se cancela (pesa más que el acta abierta)
  if (absence.penalty) return { justify: PENALIZED_TEXT, cancel: PENALIZED_TEXT };
  return absence.act && isOpenAct(absence.act.status) ? { justify: JUSTIFY_BY_ACT_TEXT } : {};
}

export function AbsenceKindBadge({ absence }: { absence: IAbsence }) {
  const kind = absenceKind(absence);
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${kind.badge}`}>{kind.label}</span>;
}

export function PeriodClosedLock() {
  return (
    <span className="tooltip tooltip-left" data-tip={PERIOD_CLOSED_TEXT}>
      <Lock className="text-base-content/50 size-4" aria-label={PERIOD_CLOSED_TEXT} />
    </span>
  );
}

/** Botones de las acciones permitidas (renglón de la tabla y detalle). */
export function AbsenceActionButtons({
  actions,
  size = "btn-xs",
  blocked,
  onAction,
}: {
  actions: AbsenceActionKind[];
  size?: "btn-xs" | "btn-sm";
  // Deshabilitadas con su razón en un tooltip
  blocked?: Partial<Record<AbsenceActionKind, string>>;
  onAction: (kind: AbsenceActionKind) => void;
}) {
  return (
    <>
      {actions.map((kind) => {
        const { button, icon: Icon } = ACTIONS[kind];
        const reason = blocked?.[kind];
        const element = (
          <button
            key={kind}
            type="button"
            className={`btn btn-ghost ${size} ${kind === "cancel" ? "text-error" : ""}`}
            disabled={!!reason}
            onClick={(event) => {
              // En la tabla, el clic del renglón abre el detalle
              event.stopPropagation();
              onAction(kind);
            }}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {button}
          </button>
        );
        return reason ? (
          <span key={kind} className="tooltip tooltip-left" data-tip={reason} onClick={(event) => event.stopPropagation()}>
            {element}
          </span>
        ) : (
          element
        );
      })}
    </>
  );
}

/**
 * Motivo obligatorio de la acción. Responde la falta actualizada; un 409 (cancelada, prenómina cerrada o alguien
 * más la cambió) se muestra y se vuelve a pedir la falta.
 */
export function AbsenceActionDialog({
  absence,
  kind,
  onClose,
  onDone,
}: {
  absence: IAbsence;
  kind: AbsenceActionKind;
  onClose: () => void;
  onDone: (absence: IAbsence) => void;
}) {
  const config = ACTIONS[kind];
  const methods = useZodForm(absenceReasonSchema, { defaultValues: { reason: "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async ({ reason }: AbsenceReasonSchemaType) => {
    const request =
      kind === "justify" || kind === "unjustify"
        ? justifyAbsence(absence.id, { justified: kind === "justify", reason })
        : kind === "cancel"
          ? cancelAbsence(absence.id, reason)
          : restoreAbsence(absence.id, reason);
    const res = await withLoading(request, config.loading);
    if (!res.success || !res.data) {
      if (res.status === 409) {
        onClose();
        await modalError(res.message);
        const fresh = await findAbsence(absence.id);
        if (fresh.success && fresh.data) onDone(fresh.data);
        return;
      }
      await showError(res);
      return false;
    }
    toast.success(res.message);
    onDone(res.data);
    onClose();
  };

  return (
    <FormDialog title={`${config.title} · #${absence.employee.employeeNumber} ${absence.employee.name}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="mb-2 text-sm">
          Falta del {formatShortDate(absence.date)}.{config.text ? ` ${config.text}` : ""}
        </p>
        <FieldTextarea<AbsenceReasonSchemaType> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        <button type="submit" className={`btn btn-sm mt-2 ${config.buttonClass}`}>
          {config.button}
        </button>
      </FormLayout>
    </FormDialog>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-base-content/60 text-xs"><IconLabel>{label}</IconLabel></dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** Datos de la falta, su justificación o cancelación, las acciones y el historial. */
export default function AbsenceDetail({
  absence,
  timeZone,
  actions,
  onAction,
  onClose,
  extra,
}: {
  absence: IAbsence;
  timeZone: string;
  actions: AbsenceActionKind[];
  onAction: (kind: AbsenceActionKind) => void;
  onClose: () => void;
  // Lo del acta de inasistencia (chip y "Levantar acta")
  extra?: ReactNode;
}) {
  const { shiftDay, justification, cancellation } = absence;
  const history = [...absence.history].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <FormDialog title={`#${absence.employee.employeeNumber} ${absence.employee.name} · ${formatShortDate(absence.date)}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Item label="Fecha">
            {formatShortDate(absence.date)} <span className="text-base-content/60 capitalize">{businessWeekday(absence.date)}</span>
          </Item>
          <Item label="Horario">
            {shiftText(shiftDay)}
            {shiftDay?.lunch && (
              <span className="text-base-content/60 block text-xs">
                Comida {shiftDay.lunch.start}–{shiftDay.lunch.end}
              </span>
            )}
          </Item>
          <Item label="Tipo">
            <AbsenceKindBadge absence={absence} />
          </Item>
          <Item label="Clave">{absence.status === "cancelled" ? "—" : absence.prepayrollCode || "—"}</Item>
        </dl>

        {extra}

        <ConditionalRender cond={absence.periodClosed}>
          <div role="status" className="alert alert-soft py-2 text-sm">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            <span>{PERIOD_CLOSED_TEXT}.</span>
          </div>
        </ConditionalRender>

        {justification && absence.status === "active" && absence.justified && (
          <p className="text-sm">
            <span className="font-medium">Justificó {justification.name}</span>
            <span className="text-base-content/60"> · {formatDateTimeIn(justification.at, timeZone)}</span>
            <span className="text-base-content/80 block">{justification.reason}</span>
          </p>
        )}
        {cancellation && absence.status === "cancelled" && (
          <p className="text-sm">
            <span className="font-medium">Canceló {cancellation.name}</span>
            <span className="text-base-content/60"> · {formatDateTimeIn(cancellation.at, timeZone)}</span>
            <span className="text-base-content/80 block">{cancellation.reason}</span>
          </p>
        )}

        <ConditionalRender cond={absence.status === "cancelled" && cancellation?.cause === "check" && !absence.periodClosed}>
          <div role="status" className="alert alert-info alert-soft py-2 text-sm">
            <span>{CHECK_CANCEL_TEXT}</span>
          </div>
        </ConditionalRender>

        <ConditionalRender cond={absence.status === "cancelled" && cancellation?.cause === "incidence" && !absence.periodClosed}>
          <div role="status" className="alert alert-info alert-soft py-2 text-sm">
            <span>{PERMIT_CANCEL_TEXT}</span>
          </div>
        </ConditionalRender>

        <ConditionalRender cond={actions.length > 0}>
          <div className="flex flex-wrap justify-end gap-2">
            <AbsenceActionButtons actions={actions} size="btn-sm" blocked={blockedAbsenceActions(absence)} onAction={onAction} />
          </div>
        </ConditionalRender>

        <section>
          <h3 className="mb-1 text-sm font-semibold">Historial</h3>
          {!history.length ? (
            <p className="text-base-content/60 text-sm">Sin movimientos.</p>
          ) : (
            <ul className="divide-base-300 divide-y">
              {history.map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="py-2 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium">{ABSENCE_ACTION_LABELS[entry.action] ?? entry.action}</span>
                    <span className="text-base-content/60 text-xs">{formatDateTimeIn(entry.at, timeZone)}</span>
                  </div>
                  <p className="text-base-content/70 text-xs">{entry.name || "Sistema"}</p>
                  {entry.reason && <p className="text-base-content/80">{entry.reason}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </FormDialog>
  );
}
