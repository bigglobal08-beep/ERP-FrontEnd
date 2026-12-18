"use client";

import { ArrowLeft, Ban, PenLine, Undo2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelPenalty, findPenalty, refusePenalty, signPenaltySlot, undoPenaltyRefusal } from "@/app/actions/penalties-actions";
import ReasonDialog from "@/components/portal/ReasonDialog";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { signaturesText } from "@/lib/adminEmployees/absenceActs";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { CANCEL_PENALTY_TEXT, PENALTY_ACTION_LABELS, type IPenalty, type PenaltySlot } from "@/lib/adminEmployees/penalties";
import { PENALTIES_PATH, penaltyPdfHref } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { ActHistory, ActSection, ActSignatureCards, PdfButton } from "../absenceActs/ActParts";
import SignHereDialog from "../absenceActs/SignHereDialog";
import { PenaltyFieldsView, PenaltyStatusBadge } from "./PenaltyParts";

/**
 * Detalle de RH: encabezado con el PDF y cancelar, datos, firmas ("Firmar aquí" y la negativa del trabajador) e
 * historial. Cada acción responde la penalización.
 */
export default function PenaltyDetail({
  initial,
  access,
  canOpenAbsences,
  timeZone,
}: {
  initial: IPenalty;
  access: IModuleAccess;
  canOpenAbsences: boolean;
  timeZone: string;
}) {
  const router = useRouter();
  const [penalty, setPenalty] = useState(initial);
  const [signing, setSigning] = useState<PenaltySlot | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const reload = async () => {
    const res = await findPenalty(penalty.id);
    if (!res.success || !res.data) return modalError(res.message);
    setPenalty(res.data);
  };

  // Un 409 (ya cambió el estado) se muestra y se recarga
  const failed = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    if (res.status === 409) await reload();
    else if (res.status === 403 || res.status === 404) router.refresh();
  };

  const run = async (request: Promise<ActionResponse<IPenalty>>, loading: string) => {
    const res = await withLoading(request, loading);
    if (!res.success || !res.data) return failed(res);
    setPenalty(res.data);
    void modalSuccess(res.message);
  };

  const refuse = async () => {
    const ok = await modalConfirm("Se asienta en la penalización que el trabajador se negó a firmar.", {
      title: "¿El trabajador se negó a firmar?",
      confirmText: "Asentar negativa",
      danger: true,
    });
    if (ok) await run(refusePenalty(penalty.id), "Asentando negativa...");
  };

  const undoRefusal = async () => {
    if (await modalConfirm("El trabajador vuelve a quedar pendiente de firmar.", { title: "¿Quitar la negativa?", confirmText: "Quitar negativa" })) {
      await run(undoPenaltyRefusal(penalty.id), "Quitando negativa...");
    }
  };

  const pending = penalty.status === "pendingSignatures";
  const canCancel = access.delete && penalty.status !== "cancelled" && !penalty.periodClosed;

  const slotActions = (slot: PenaltySlot) => {
    if (!pending || !access.update) return null;
    return (
      <>
        {!slot.done && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setSigning(slot)}>
            <PenLine className="size-3.5" aria-hidden="true" />
            Firmar aquí
          </button>
        )}
        {slot.role === "employee" && !slot.signedBy && !slot.refused && (
          <button type="button" className="btn btn-ghost btn-xs text-warning" onClick={() => void refuse()}>
            <UserX className="size-3.5" aria-hidden="true" />
            Se negó a firmar
          </button>
        )}
        {slot.role === "employee" && slot.refused && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => void undoRefusal()}>
            <Undo2 className="size-3.5" aria-hidden="true" />
            Quitar negativa
          </button>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <PendingLink href={`${PENALTIES_PATH}?tab=penalties`} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Penalizaciones
        </PendingLink>
        <PageTitle title={`Penalización · ${penalty.employeeName}`}>
          <PenaltyStatusBadge status={penalty.status} />
          <PdfButton href={penaltyPdfHref(penalty.id)} />
          {canCancel && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
              <Ban className="size-4" aria-hidden="true" />
              Cancelar penalización
            </button>
          )}
        </PageTitle>
      </div>

      <ConditionalRender cond={penalty.periodClosed && penalty.status !== "cancelled"}>
        <div role="status" className="alert alert-soft py-2 text-sm">
          La prenómina de algún día de castigo ya se cerró: la penalización ya no se puede cancelar.
        </div>
      </ConditionalRender>

      <ActSection title="Datos de la penalización">
        <PenaltyFieldsView penalty={penalty} canOpenAbsences={canOpenAbsences} />
        {penalty.cancellation && (
          <p className="text-sm">
            <span className="font-medium">Cancelada por {penalty.cancellation.name}</span>
            <span className="text-base-content/60"> · {formatDateTimeIn(penalty.cancellation.at, timeZone)}</span>
            <span className="text-base-content/80 block">{penalty.cancellation.reason}</span>
          </p>
        )}
      </ActSection>

      <ActSection title={`Firmas · ${signaturesText(penalty)}`}>
        <ActSignatureCards signatures={penalty.signatures} timeZone={timeZone} actions={slotActions} />
      </ActSection>

      <ActSection title="Historial">
        <ActHistory history={penalty.history} timeZone={timeZone} labels={PENALTY_ACTION_LABELS} />
      </ActSection>

      {signing && (
        <SignHereDialog<IPenalty>
          slot={signing}
          onSign={(input) => signPenaltySlot(penalty.id, signing.id, input)}
          onClose={() => setSigning(null)}
          onSigned={setPenalty}
          onFailure={failed}
        />
      )}
      {cancelling && (
        <ReasonDialog<{ id: string }>
          title={`Cancelar penalización · ${penalty.employeeName}`}
          required
          submitLabel="Cancelar penalización"
          loading="Cancelando penalización..."
          onConfirm={(reason) => cancelPenalty(penalty.id, reason)}
          onSuccess={(res) => {
            void modalSuccess(res.message);
            void reload();
          }}
          onFailure={failed}
          onClose={() => setCancelling(false)}
        >
          <div role="alert" className="alert alert-soft alert-warning mb-2 py-2 text-sm">
            {CANCEL_PENALTY_TEXT}.
          </div>
        </ReasonDialog>
      )}
    </div>
  );
}
