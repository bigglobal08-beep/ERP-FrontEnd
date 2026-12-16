"use client";

import { Check, PartyPopper, ShieldCheck, Trash2, X } from "lucide-react";
import {
  confirmVacationEnjoyment,
  deleteMyVacation,
  rejectVacation,
  signVacation,
} from "@/app/actions/portal-actions";
import { modalSuccess } from "@/components/ui/modal/modal";
import { DELETE_VACATION_TEXT, vacationWhen, type IVacation } from "@/lib/adminEmployees/vacations";
import type { ActionResponse } from "@/lib/definitions";
import ReasonDialog from "./ReasonDialog";
import SecretDialog from "./SecretDialog";

export type VacationActionKind = "sign" | "reject" | "delete" | "confirm";
export type VacationAction = { vacation: IVacation; kind: VacationActionKind };

const SIGN_LABEL = { leader: "Autorizar", doh: "Validar" } as const;

/**
 * Botones según lo que diga el back: autorizar o validar (canSign), rechazar (canReject), eliminar (canDelete; en la
 * bandeja solo si no puede rechazar, igual que Permisos) y "Confirmar que las disfruté" (canConfirmEnjoyment).
 */
export function VacationActionButtons({
  vacation,
  size,
  deleteWithReject = true,
  onAction,
}: {
  vacation: IVacation;
  size: "btn-xs" | "btn-sm";
  // false: "Eliminar" no sale junto a "Rechazar" (bandeja Por firmar)
  deleteWithReject?: boolean;
  onAction: (action: VacationAction) => void;
}) {
  const icon = size === "btn-xs" ? "size-3.5" : "size-4";
  return (
    <>
      {vacation.canConfirmEnjoyment && (
        <button type="button" className={`btn btn-primary ${size}`} onClick={() => onAction({ vacation, kind: "confirm" })}>
          <PartyPopper className={icon} aria-hidden="true" />
          Confirmar que las disfruté
        </button>
      )}
      {vacation.canSign && (
        <button type="button" className={`btn btn-primary ${size}`} onClick={() => onAction({ vacation, kind: "sign" })}>
          {vacation.canSign === "doh" ? <ShieldCheck className={icon} aria-hidden="true" /> : <Check className={icon} aria-hidden="true" />}
          {SIGN_LABEL[vacation.canSign]}
        </button>
      )}
      {vacation.canReject && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ vacation, kind: "reject" })}>
          <X className={icon} aria-hidden="true" />
          Rechazar
        </button>
      )}
      {vacation.canDelete && (deleteWithReject || !vacation.canReject) && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ vacation, kind: "delete" })}>
          <Trash2 className={icon} aria-hidden="true" />
          Eliminar
        </button>
      )}
    </>
  );
}

/**
 * Diálogos de las acciones del portal. Firmar, rechazar y confirmar piden NIP o contraseña (un NIP equivocado se
 * marca en el campo y no cierra la sesión). Al terminar se muestra el mensaje del back y se avisa con onDone.
 */
export function VacationActionDialogs({
  action,
  deleteReasonRequired,
  onDone,
  onFailure,
  onClose,
}: {
  action: VacationAction | null;
  // Portal propio: motivo opcional; como líder o RH: obligatorio (igual que Permisos)
  deleteReasonRequired: boolean;
  onDone: (action: VacationAction, response: ActionResponse<unknown>) => void;
  onFailure: (response: ActionResponse<unknown>) => void | Promise<void>;
  onClose: () => void;
}) {
  if (!action) return null;
  const { vacation, kind } = action;
  const summary = (
    <p className="mb-2 text-sm">
      #{vacation.employee.employeeNumber} {vacation.employee.name} · {vacationWhen(vacation)}
    </p>
  );
  const succeed = async (response: ActionResponse<unknown>) => {
    onDone(action, response);
    await modalSuccess(response.message);
  };

  if (kind === "delete") {
    return (
      <ReasonDialog<{ id: string }>
        title="Eliminar vacaciones"
        required={deleteReasonRequired}
        submitLabel="Eliminar"
        loading="Eliminando vacaciones..."
        onConfirm={(reason) => deleteMyVacation(vacation.id, reason || undefined)}
        onSuccess={(res) => void succeed(res)}
        onFailure={onFailure}
        onClose={onClose}
      >
        <p className="mb-2 text-sm">
          #{vacation.employee.employeeNumber} {vacation.employee.name} · {vacationWhen(vacation)}. {DELETE_VACATION_TEXT}
        </p>
      </ReasonDialog>
    );
  }
  if (kind === "reject") {
    return (
      <SecretDialog<IVacation>
        title="Rechazar vacaciones"
        submitLabel="Rechazar"
        submitClass="btn-error"
        loading="Rechazando vacaciones..."
        withReason
        onConfirm={({ secret, reason }) => rejectVacation(vacation.id, { secret, reason })}
        onSuccess={(res) => void succeed(res)}
        onFailure={onFailure}
        onClose={onClose}
      >
        {summary}
      </SecretDialog>
    );
  }
  if (kind === "confirm") {
    return (
      <SecretDialog<IVacation>
        title="Confirmar que las disfruté"
        submitLabel="Confirmar"
        loading="Confirmando..."
        onConfirm={({ secret }) => confirmVacationEnjoyment(vacation.id, secret)}
        onSuccess={(res) => void succeed(res)}
        onFailure={onFailure}
        onClose={onClose}
      >
        <p className="mb-2 text-sm">Firma con tu NIP o contraseña que sí disfrutaste tus vacaciones del {vacationWhen(vacation)}.</p>
      </SecretDialog>
    );
  }
  const label = vacation.canSign === "doh" ? "Validar" : "Autorizar";
  return (
    <SecretDialog<IVacation>
      title={`${label} vacaciones`}
      submitLabel={label}
      loading="Firmando vacaciones..."
      onConfirm={({ secret }) => signVacation(vacation.id, secret)}
      onSuccess={(res) => void succeed(res)}
      onFailure={onFailure}
      onClose={onClose}
    >
      {summary}
    </SecretDialog>
  );
}
