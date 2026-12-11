"use client";

import { Check, Eye, Inbox, ShieldCheck, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { deleteMyPermit, rejectPermit, signPermit } from "@/app/actions/portal-actions";
import { modalError } from "@/components/ui/modal/modal";
import PageTitle from "@/components/ui/PageTitle";
import type { ActionResponse } from "@/lib/definitions";
import { permitDuration, permitWhen, type IPermit } from "@/lib/adminEmployees/permits";
import PermitDetail, { IncidenceStatusBadge } from "./PermitDetail";
import { dropOpenParam } from "./PermitFilters";
import ReasonDialog from "./ReasonDialog";
import SecretDialog from "./SecretDialog";
import useMissingSignature from "./useMissingSignature";

type Action = { permit: IPermit; kind: "sign" | "reject" | "delete" };

const SIGN_LABEL = { leader: "Autorizar", doh: "Validar" } as const;

/** Botones según lo que trae el permiso: líder autoriza o rechaza; RH valida o, si no procede, elimina con motivo. */
function PermitActions({ permit, size, onAction }: { permit: IPermit; size: "btn-xs" | "btn-sm"; onAction: (action: Action) => void }) {
  return (
    <>
      {permit.canSign && (
        <button type="button" className={`btn btn-primary ${size}`} onClick={() => onAction({ permit, kind: "sign" })}>
          {permit.canSign === "doh" ? <ShieldCheck className="size-3.5" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
          {SIGN_LABEL[permit.canSign]}
        </button>
      )}
      {permit.canReject && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ permit, kind: "reject" })}>
          <X className="size-3.5" aria-hidden="true" />
          Rechazar
        </button>
      )}
      {permit.canDelete && !permit.canReject && (
        <button type="button" className={`btn btn-ghost text-error ${size}`} onClick={() => onAction({ permit, kind: "delete" })}>
          <Trash2 className="size-3.5" aria-hidden="true" />
          Eliminar
        </button>
      )}
    </>
  );
}

/** Por firmar: permisos de otros que la persona puede firmar ahora (como líder o RH). */
export default function ToSignScreen({
  permits,
  error,
  timeZone,
  opened,
  openError,
}: {
  permits: IPermit[];
  error: string | null;
  timeZone: string;
  // Permiso que se abrió desde la campana (?open=id); puede ya no estar en la bandeja
  opened: IPermit | null;
  openError: string | null;
}) {
  const router = useRouter();
  const missingSignature = useMissingSignature();
  // Los que ya se firmaron, rechazaron o eliminaron salen de la bandeja
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState<IPermit | null>(opened);
  const [action, setAction] = useState<Action | null>(null);

  useEffect(() => {
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const rows = permits.filter((permit) => !done.includes(permit.id));

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  const finish = (permit: IPermit, message: string) => {
    toast.success(message);
    setDone((list) => [...list, permit.id]);
    if (open?.id === permit.id) close();
  };

  // 409 "Alguien más firmó o cambió el permiso": se muestra y se recarga la bandeja
  const onFailure = async (res: ActionResponse<unknown>) => {
    if (await missingSignature(res)) return;
    await modalError(res.message);
    if (res.status === 409 || res.status === 404) {
      close();
      router.refresh();
    }
  };

  const signedBefore = (permit: IPermit) =>
    permit.signatures
      .filter((slot) => slot.status === "signed")
      .map((slot) => `${slot.label}: ${slot.signedBy?.name ?? "—"}`)
      .join(" · ");

  return (
    <>
      <PageTitle title="Por firmar" />
      {error ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {error}
        </div>
      ) : !rows.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-10 text-sm">
          <Inbox className="size-8" aria-hidden="true" />
          No tienes permisos por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((permit) => (
            <li key={permit.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">
                      #{permit.employee.employeeNumber} {permit.employee.name}
                    </p>
                    <p className="text-base-content/60 text-xs">{permit.department?.name ?? "Sin departamento"}</p>
                  </div>
                  <IncidenceStatusBadge status={permit.status} />
                </div>
                <p className="text-sm">
                  <span className="font-medium">{permit.type.name}</span>
                  <span className="text-base-content/60"> · {permit.type.withPay ? "Con goce" : "Sin goce"}</span>
                </p>
                <p className="text-sm">
                  {permitWhen(permit)} <span className="text-base-content/60">· {permitDuration(permit)}</span>
                </p>
                <p className="text-base-content/80 text-sm break-words">{permit.reason}</p>
                {signedBefore(permit) && <p className="text-base-content/60 text-xs break-words">Firmó: {signedBefore(permit)}</p>}
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setOpen(permit)}>
                    <Eye className="size-3.5" aria-hidden="true" />
                    Ver
                  </button>
                  <PermitActions permit={permit} size="btn-xs" onAction={setAction} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <PermitDetail
          key={open.id}
          permit={open}
          timeZone={timeZone}
          onClose={close}
          actions={
            open.canSign || open.canReject || open.canDelete ? (
              <PermitActions permit={open} size="btn-sm" onAction={setAction} />
            ) : undefined
          }
        />
      )}
      {action?.kind === "sign" && (
        <SecretDialog<IPermit>
          title={`${action.permit.canSign === "doh" ? "Validar" : "Autorizar"} permiso`}
          submitLabel={action.permit.canSign === "doh" ? "Validar" : "Autorizar"}
          loading="Firmando permiso..."
          onConfirm={({ secret }) => signPermit(action.permit.id, secret)}
          onSuccess={(res) => finish(action.permit, res.message)}
          onFailure={onFailure}
          onClose={() => setAction(null)}
        >
          <p className="mb-2 text-sm">
            #{action.permit.employee.employeeNumber} {action.permit.employee.name} · {action.permit.type.name} · {permitWhen(action.permit)}
          </p>
        </SecretDialog>
      )}
      {action?.kind === "reject" && (
        <SecretDialog<IPermit>
          title="Rechazar permiso"
          submitLabel="Rechazar"
          submitClass="btn-error"
          loading="Rechazando permiso..."
          withReason
          onConfirm={({ secret, reason }) => rejectPermit(action.permit.id, { secret, reason })}
          onSuccess={(res) => finish(action.permit, res.message)}
          onFailure={onFailure}
          onClose={() => setAction(null)}
        >
          <p className="mb-2 text-sm">
            #{action.permit.employee.employeeNumber} {action.permit.employee.name} · {action.permit.type.name} · {permitWhen(action.permit)}
          </p>
        </SecretDialog>
      )}
      {action?.kind === "delete" && (
        <ReasonDialog<{ id: string }>
          title="Eliminar permiso"
          required
          submitLabel="Eliminar"
          loading="Eliminando permiso..."
          onConfirm={(reason) => deleteMyPermit(action.permit.id, reason)}
          onSuccess={(res) => finish(action.permit, res.message)}
          onFailure={onFailure}
          onClose={() => setAction(null)}
        >
          <p className="mb-2 text-sm">
            #{action.permit.employee.employeeNumber} {action.permit.employee.name} · {action.permit.type.name} · {permitWhen(action.permit)}. Si ya
            estaba autorizado, sus días ya pasados vuelven a llevar falta.
          </p>
        </ReasonDialog>
      )}
    </>
  );
}
