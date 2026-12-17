"use client";

import { Check, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { deleteMyOvertime, previewOvertimeValidation, rejectOvertime, signOvertime } from "@/app/actions/portal-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  hoursText,
  OVERTIME_SIGN_LABEL,
  SUGGESTED_INFO,
  type IOvertime,
  type IOvertimeValidationPreview,
} from "@/lib/adminEmployees/overtime";
import type { ActionResponse } from "@/lib/definitions";
import { overtimeValidationSchema, type OvertimeValidationSchemaType } from "@/schemas/overtime.schema";
import ReasonDialog from "./ReasonDialog";
import SecretDialog from "./SecretDialog";

export type OvertimeActionKind = "sign" | "reject" | "delete";
export type OvertimeAction = { overtime: IOvertime; kind: OvertimeActionKind; own: boolean };

/** Las suyas que capturó su líder: eliminar es "No las reconozco" y pide el motivo. */
const disowns = (overtime: IOvertime, own: boolean) => own && overtime.capturedBy === "leader";

/**
 * Botones según lo que diga el back: firmar la casilla que le toca (canSign), rechazar (canReject) y eliminar
 * (canDelete; en la bandeja solo si no puede rechazar, igual que Permisos). own: quien mira es el empleado.
 */
export function OvertimeActionButtons({
  overtime,
  own,
  size,
  deleteWithReject = true,
  onAction,
}: {
  overtime: IOvertime;
  own: boolean;
  size: "btn-xs" | "btn-sm";
  // false: "Eliminar" no sale junto a "Rechazar" (bandeja Por firmar)
  deleteWithReject?: boolean;
  onAction: (action: OvertimeAction) => void;
}) {
  const icon = size === "btn-xs" ? "size-3.5" : "size-4";
  return (
    <>
      {overtime.canSign && (
        <button type="button" className={`btn btn-primary ${size}`} onClick={() => onAction({ overtime, kind: "sign", own })}>
          {overtime.canSign === "doh" ? <ShieldCheck className={icon} aria-hidden="true" /> : <Check className={icon} aria-hidden="true" />}
          {OVERTIME_SIGN_LABEL[overtime.canSign]}
        </button>
      )}
      {overtime.canReject && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ overtime, kind: "reject", own })}>
          <X className={icon} aria-hidden="true" />
          Rechazar
        </button>
      )}
      {overtime.canDelete && (deleteWithReject || !overtime.canReject) && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ overtime, kind: "delete", own })}>
          <Trash2 className={icon} aria-hidden="true" />
          {disowns(overtime, own) ? "No las reconozco" : "Eliminar"}
        </button>
      )}
    </>
  );
}

const summaryText = (overtime: IOvertime) =>
  `#${overtime.employee.employeeNumber} ${overtime.employee.name} · ${formatShortDate(overtime.date)} · ${hoursText(overtime.hours)}`;

/**
 * Diálogos de las acciones del portal. Firmar y rechazar piden NIP o contraseña (un NIP equivocado se marca en el
 * campo y no cierra la sesión). Validar (RH) abre antes el reparto en dobles y triples. Al terminar se muestra el
 * mensaje del back y se avisa con onDone.
 */
export function OvertimeActionDialogs({
  action,
  deleteReasonRequired,
  onDone,
  onFailure,
  onClose,
}: {
  action: OvertimeAction | null;
  // Portal propio: motivo opcional (salvo "No las reconozco"); como líder o RH: obligatorio (igual que Permisos)
  deleteReasonRequired: boolean;
  onDone: (action: OvertimeAction, response: ActionResponse<unknown>) => void;
  onFailure: (response: ActionResponse<unknown>) => void | Promise<void>;
  onClose: () => void;
}) {
  if (!action) return null;
  const { overtime, kind, own } = action;
  const summary = <p className="mb-2 text-sm">{summaryText(overtime)}</p>;
  const succeed = async (response: ActionResponse<unknown>) => {
    onDone(action, response);
    await modalSuccess(response.message);
  };

  if (kind === "delete") {
    const disown = disowns(overtime, own);
    return (
      <ReasonDialog<{ id: string }>
        title={disown ? "No reconozco estas horas extras" : "Eliminar horas extras"}
        required={deleteReasonRequired || disown}
        submitLabel={disown ? "No las reconozco" : "Eliminar"}
        loading="Eliminando horas extras..."
        onConfirm={(reason) => deleteMyOvertime(overtime.id, reason || undefined)}
        onSuccess={(res) => void succeed(res)}
        onFailure={onFailure}
        onClose={onClose}
      >
        <p className="mb-2 text-sm">
          {summaryText(overtime)}.{disown ? " Se eliminan y tu líder ve el motivo." : ""}
        </p>
      </ReasonDialog>
    );
  }
  if (kind === "reject") {
    return (
      <SecretDialog<IOvertime>
        title="Rechazar horas extras"
        submitLabel="Rechazar"
        submitClass="btn-error"
        loading="Rechazando horas extras..."
        withReason
        onConfirm={({ secret, reason }) => rejectOvertime(overtime.id, { secret, reason })}
        onSuccess={(res) => void succeed(res)}
        onFailure={onFailure}
        onClose={onClose}
      >
        {summary}
      </SecretDialog>
    );
  }
  if (overtime.canSign === "doh") {
    return <ValidateOvertimeDialog overtime={overtime} onSuccess={(res) => void succeed(res)} onFailure={onFailure} onClose={onClose} />;
  }
  const label = overtime.canSign ? OVERTIME_SIGN_LABEL[overtime.canSign] : "Firmar";
  return (
    <SecretDialog<IOvertime>
      title={overtime.canSign === "employee" ? "Firmar mis horas extras" : `${label} · horas extras`}
      submitLabel={overtime.canSign === "employee" ? "Firmar" : label}
      loading="Firmando horas extras..."
      onConfirm={({ secret }) => signOvertime(overtime.id, { secret })}
      onSuccess={(res) => void succeed(res)}
      onFailure={onFailure}
      onClose={onClose}
    >
      {summary}
    </SecretDialog>
  );
}

// Vista previa de la validación: la respuesta o el error del back
type PreviewState = { data: IOvertimeValidationPreview | null; error: string | null };

/**
 * Validar como RH: pide al back lo que registró el checador fuera del horario y el reparto sugerido. Con problem (ej.
 * todavía no termina el día) no se puede validar. Dobles y triples vienen precargados con lo sugerido.
 */
function ValidateOvertimeDialog({
  overtime,
  onSuccess,
  onFailure,
  onClose,
}: {
  overtime: IOvertime;
  onSuccess: (response: ActionResponse<IOvertime>) => void;
  onFailure: (response: ActionResponse<unknown>) => void | Promise<void>;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState<PreviewState | null>(null);

  useEffect(() => {
    let alive = true;
    void previewOvertimeValidation(overtime.id).then((res) => {
      if (alive) setPreview({ data: res.success ? (res.data ?? null) : null, error: res.success ? null : res.message });
    });
    return () => {
      alive = false;
    };
  }, [overtime.id]);

  const data = preview?.data ?? null;
  const problem = data?.problem ?? preview?.error ?? null;

  return (
    <FormDialog title="Validar horas extras" onClose={onClose}>
      <p className="mb-2 text-sm">{summaryText(overtime)}</p>
      {!preview ? (
        <p className="text-base-content/60 flex items-center gap-2 text-sm">
          <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          Revisando lo que registró el checador…
        </p>
      ) : (
        <>
          <ConditionalRender cond={!!data}>
            <p className="text-sm">
              Capturadas: <strong>{hoursText(overtime.hours)}</strong> · El checador registra{" "}
              <strong>{hoursText(data?.checkerHours ?? 0)}</strong> fuera del horario · Esta semana lleva{" "}
              <strong>{hoursText(overtime.weekHours)}</strong>
            </p>
          </ConditionalRender>
          <ConditionalRender cond={!!problem}>
            <p className="text-error mt-2 text-sm">{problem}</p>
          </ConditionalRender>
          {data && (
            <SplitForm
              overtime={overtime}
              preview={data}
              disabled={!!problem}
              onSuccess={(res) => {
                onClose();
                onSuccess(res);
              }}
              onFailure={async (res) => {
                onClose();
                await onFailure(res);
              }}
            />
          )}
        </>
      )}
    </FormDialog>
  );
}

/** Dobles y triples (medias horas): la suma mayor que 0 y sin pasar de lo capturado ni de lo del checador. */
function SplitForm({
  overtime,
  preview,
  disabled,
  onSuccess,
  onFailure,
}: {
  overtime: IOvertime;
  preview: IOvertimeValidationPreview;
  disabled: boolean;
  onSuccess: (response: ActionResponse<IOvertime>) => void;
  onFailure: (response: ActionResponse<unknown>) => void | Promise<void>;
}) {
  const max = Math.min(overtime.hours, preview.checkerHours);
  const methods = useZodForm(overtimeValidationSchema(max), {
    defaultValues: preview.suggested,
    // Revisa en vivo que la suma no pase del tope
    mode: "onChange",
  });
  const showError = useActionError(methods.setError);
  const [pending, setPending] = useState<OvertimeValidationSchemaType | null>(null);

  const onSubmit = (values: OvertimeValidationSchemaType) => {
    if (disabled) return false as const;
    setPending(values);
    // Los valores siguen en el formulario hasta que se firma
    return false as const;
  };

  return (
    <>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="text-base-content/60 mt-2 text-xs">{SUGGESTED_INFO}. Máximo {hoursText(max)} entre las dos.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <FieldNumber<OvertimeValidationSchemaType> name="doubleHours" label="Dobles *" decimals={1} info={SUGGESTED_INFO} disabled={disabled} />
          <FieldNumber<OvertimeValidationSchemaType> name="tripleHours" label="Triples *" decimals={1} info={SUGGESTED_INFO} disabled={disabled} />
        </div>
        <button type="submit" className="btn btn-primary btn-sm mt-3" disabled={disabled}>
          <ShieldCheck className="size-4" aria-hidden="true" />
          Validar
        </button>
      </FormLayout>

      {pending && (
        <SecretDialog<IOvertime>
          title="Firmar validación"
          submitLabel="Validar"
          loading="Validando horas extras..."
          onConfirm={({ secret }) => signOvertime(overtime.id, { secret, ...pending })}
          onSuccess={onSuccess}
          onFailure={async (res) => {
            // 400 con error en doubleHours o tripleHours (ej. más de lo que registró el checador): en su campo
            if (res.status === 400 && res.fieldErrors?.some((error) => error.field === "doubleHours" || error.field === "tripleHours")) {
              await showError(res);
              return;
            }
            if (res.status === 400) {
              await modalError(res.message);
              return;
            }
            await onFailure(res);
          }}
          onClose={() => setPending(null)}
        >
          <p className="mb-2 text-sm">
            Dobles: {hoursText(pending.doubleHours)} · Triples: {hoursText(pending.tripleHours)}. Confirma con tu NIP o contraseña.
          </p>
        </SecretDialog>
      )}
    </>
  );
}
