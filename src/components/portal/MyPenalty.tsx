"use client";

import { ArrowLeft, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { findMyPenalty, signMyPenalty } from "@/app/actions/portal-actions";
import { ActSection, ActSignatureCards, PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { PenaltyFieldsView, PenaltyStatusBadge } from "@/components/adminEmployees/penalties/PenaltyParts";
import { modalConfirm, modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { datesText, type IPenaltyForPerson } from "@/lib/adminEmployees/penalties";
import { isMissingSignature } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { MY_SIGNATURE_PATH, myPenaltyHref, myPenaltyPdfHref, TO_SIGN_PATH } from "@/lib/portal/interface";
import SecretDialog from "./SecretDialog";

/** "Penalización de <nombre> — <motivo> — castigo: <días> — firmas como <casilla>". */
export const penaltyToSignText = (penalty: IPenaltyForPerson) =>
  `Penalización de ${penalty.employeeName} — ${penalty.reason} — castigo: ${datesText(penalty.days)}${
    penalty.canSign ? ` — firmas como ${penalty.canSign.label}` : ""
  }`;

/**
 * Firmar la penalización: NIP o contraseña con mi firma guardada. Sin firma guardada (409) ofrece ir a Mi firma y
 * regresar. Un NIP equivocado marca el campo; 429 bloquea 15 minutos.
 */
export function SignMyPenaltyDialog({
  penalty,
  onSigned,
  onClose,
}: {
  penalty: IPenaltyForPerson;
  onSigned: (penalty: IPenaltyForPerson, message: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();

  const onFailure = async (res: ActionResponse<IPenaltyForPerson>) => {
    if (isMissingSignature(res)) {
      const go = await modalConfirm(`${res.message}. Después de guardarla regresas a la penalización para firmar.`, {
        title: "Falta tu firma",
        confirmText: "Ir a Mi firma",
        cancelText: "Ahora no",
      });
      if (go) router.push(`${MY_SIGNATURE_PATH}?back=${encodeURIComponent(myPenaltyHref(penalty.id))}`);
      return;
    }
    // 409: ya firmé, ya no me toca o la cancelaron; 404: ya no estoy en la penalización
    await modalError(res.message);
    router.refresh();
  };

  return (
    <SecretDialog<IPenaltyForPerson>
      title={`Firmar penalización · ${penalty.canSign?.label ?? ""}`}
      submitLabel="Firmar"
      loading="Firmando penalización..."
      onConfirm={(values) => signMyPenalty(penalty.id, values)}
      onSuccess={(res) => res.data && onSigned(res.data, res.message)}
      onFailure={onFailure}
      onClose={onClose}
    >
      <p className="mb-2 text-sm">{penaltyToSignText(penalty)}. Firmas con tu firma guardada.</p>
    </SecretDialog>
  );
}

/** Detalle de solo lectura para un firmante: leer el PDF, datos, firmas y, si le toca, Firmar. */
export default function MyPenalty({ initial, timeZone }: { initial: IPenaltyForPerson; timeZone: string }) {
  const [penalty, setPenalty] = useState(initial);
  const [signing, setSigning] = useState(false);

  const onSigned = async (signed: IPenaltyForPerson, message: string) => {
    setPenalty(signed);
    await modalSuccess(message);
    // Por si el back no regresó la vista completa: se vuelve a pedir
    const fresh = await findMyPenalty(signed.id);
    if (fresh.success && fresh.data) setPenalty(fresh.data);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <PendingLink href={`${TO_SIGN_PATH}?ref=penalty`} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Por firmar
        </PendingLink>
        <PageTitle title="Penalización">
          <PenaltyStatusBadge status={penalty.status} />
          <PdfButton href={myPenaltyPdfHref(penalty.id)} label="Leer penalización" primary={!penalty.canSign} />
          {penalty.canSign && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(true)}>
              <PenLine className="size-4" aria-hidden="true" />
              Firmar como {penalty.canSign.label}
            </button>
          )}
        </PageTitle>
      </div>

      {penalty.canSign && (
        <div role="status" className="alert alert-info alert-soft py-2 text-sm">
          Te toca firmar como {penalty.canSign.label}. Lee la penalización antes de firmar.
        </div>
      )}

      <ActSection title="Datos de la penalización">
        <PenaltyFieldsView penalty={penalty} />
      </ActSection>

      <ActSection title="Firmas">
        <ActSignatureCards signatures={penalty.signatures} timeZone={timeZone} />
      </ActSection>

      {signing && (
        <SignMyPenaltyDialog penalty={penalty} onSigned={(signed, message) => void onSigned(signed, message)} onClose={() => setSigning(false)} />
      )}
    </div>
  );
}
