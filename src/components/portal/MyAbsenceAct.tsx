"use client";

import { ArrowLeft, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { findMyAbsenceAct, signMyAbsenceAct } from "@/app/actions/portal-actions";
import {
  ActDeterminationView,
  ActFieldsView,
  ActSection,
  ActSignatureCards,
  ActStatusBadge,
  ActSummary,
  HearingCountdown,
  PdfButton,
} from "@/components/adminEmployees/absenceActs/ActParts";
import { modalConfirm, modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import type { IAbsenceActForPerson } from "@/lib/adminEmployees/absenceActs";
import { isMissingSignature } from "@/lib/adminEmployees/permits";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import { MY_SIGNATURE_PATH, myAbsenceActHref, myAbsenceActPdfHref, TO_SIGN_PATH } from "@/lib/portal/interface";
import SecretDialog from "./SecretDialog";

/** "Acta de inasistencia de <nombre> — falta del <día> — firmas como <casilla>". */
export const actToSignText = (act: IAbsenceActForPerson) =>
  `Acta de inasistencia de ${act.employeeName} — falta del ${formatShortDate(act.absenceDate)}${act.canSign ? ` — firmas como ${act.canSign.label}` : ""}`;

/**
 * Firmar mi acta: NIP o contraseña con mi firma guardada. Sin firma guardada (409) ofrece ir a Mi firma y regresar.
 * Un NIP equivocado marca el campo (no cierra la sesión); 429 bloquea 15 minutos.
 */
export function SignMyActDialog({
  act,
  onSigned,
  onClose,
}: {
  act: IAbsenceActForPerson;
  onSigned: (act: IAbsenceActForPerson, message: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();

  const onFailure = async (res: ActionResponse<IAbsenceActForPerson>) => {
    if (isMissingSignature(res)) {
      const go = await modalConfirm(`${res.message}. Después de guardarla regresas al acta para firmar.`, {
        title: "Falta tu firma",
        confirmText: "Ir a Mi firma",
        cancelText: "Ahora no",
      });
      if (go) router.push(`${MY_SIGNATURE_PATH}?back=${encodeURIComponent(myAbsenceActHref(act.id))}`);
      return;
    }
    // 409: ya firmé, ya no me toca o asentaron mi negativa; 404: ya no estoy en el acta
    await modalError(res.message);
    router.refresh();
  };

  return (
    <SecretDialog<IAbsenceActForPerson>
      title={`Firmar acta · ${act.canSign?.label ?? ""}`}
      submitLabel="Firmar"
      loading="Firmando acta..."
      onConfirm={(values) => signMyAbsenceAct(act.id, values)}
      onSuccess={(res) => res.data && onSigned(res.data, res.message)}
      onFailure={onFailure}
      onClose={onClose}
    >
      <p className="mb-2 text-sm">{actToSignText(act)}. Firmas con tu firma guardada.</p>
    </SecretDialog>
  );
}

/** Detalle de solo lectura para un firmante: leer el PDF (borrador), datos, firmas y, si le toca, Firmar. */
export default function MyAbsenceAct({ initial, timeZone }: { initial: IAbsenceActForPerson; timeZone: string }) {
  const [act, setAct] = useState(initial);
  const [signing, setSigning] = useState(false);

  const onSigned = async (signed: IAbsenceActForPerson, message: string) => {
    setAct(signed);
    await modalSuccess(message);
    // Por si el back no regresó la vista completa: se vuelve a pedir
    const fresh = await findMyAbsenceAct(signed.id);
    if (fresh.success && fresh.data) setAct(fresh.data);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <PendingLink href={TO_SIGN_PATH} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Por firmar
        </PendingLink>
        <PageTitle title="Acta de inasistencia">
          <ActStatusBadge status={act.status} />
          <PdfButton href={myAbsenceActPdfHref(act.id)} label="Leer acta" primary={!act.canSign} />
          {act.canSign && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(true)}>
              <PenLine className="size-4" aria-hidden="true" />
              Firmar como {act.canSign.label}
            </button>
          )}
        </PageTitle>
      </div>

      {act.canSign && (
        <div role="status" className="alert alert-info alert-soft py-2 text-sm">
          Te toca firmar como {act.canSign.label}. Lee el acta antes de firmar.
        </div>
      )}

      <section className="card card-border bg-base-100">
        <div className="card-body p-4">
          <ActSummary act={act} />
        </div>
      </section>

      {act.status === "hearing" && <HearingCountdown act={act} timeZone={timeZone} />}

      <ActSection title="Datos del acta">
        <ActFieldsView act={act} />
      </ActSection>

      <ActSection title="Firmas">
        <ActSignatureCards signatures={act.signatures} timeZone={timeZone} />
      </ActSection>

      {act.status === "concluded" && (
        <ActSection title="Determinación">
          <ActDeterminationView act={act} timeZone={timeZone} />
        </ActSection>
      )}

      {signing && <SignMyActDialog act={act} onSigned={(signed, message) => void onSigned(signed, message)} onClose={() => setSigning(false)} />}
    </div>
  );
}
