"use client";

import { ArrowLeft, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { findMyCertificate, signMyCertificate } from "@/app/actions/portal-actions";
import { ActSection, ActSignatureCards, PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { CertificateFieldsView, CertificateStatusBadge } from "@/components/adminEmployees/certificates/CertificateParts";
import { modalConfirm, modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { sanctionText, type ICertificateForPerson } from "@/lib/adminEmployees/certificates";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { isMissingSignature } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { MY_SIGNATURE_PATH, myCertificateHref, myCertificatePdfHref, TO_SIGN_PATH } from "@/lib/portal/interface";
import SecretDialog from "./SecretDialog";

/** "Constancia de <nombre> — hechos del <fecha> — <sanción> — firmas como <casilla>". */
export const certificateToSignText = (certificate: ICertificateForPerson) =>
  `Constancia de ${certificate.employeeName} — hechos del ${formatShortDate(certificate.eventDate)} — ${sanctionText(certificate.sanction)}${
    certificate.canSign ? ` — firmas como ${certificate.canSign.label}` : ""
  }`;

/**
 * Firmar la constancia: NIP o contraseña con mi firma guardada. Sin firma guardada (409) ofrece ir a Mi firma y
 * regresar. Un NIP equivocado marca el campo; 429 bloquea 15 minutos.
 */
export function SignMyCertificateDialog({
  certificate,
  onSigned,
  onClose,
}: {
  certificate: ICertificateForPerson;
  onSigned: (certificate: ICertificateForPerson, message: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();

  const onFailure = async (res: ActionResponse<ICertificateForPerson>) => {
    if (isMissingSignature(res)) {
      const go = await modalConfirm(`${res.message}. Después de guardarla regresas a la constancia para firmar.`, {
        title: "Falta tu firma",
        confirmText: "Ir a Mi firma",
        cancelText: "Ahora no",
      });
      if (go) router.push(`${MY_SIGNATURE_PATH}?back=${encodeURIComponent(myCertificateHref(certificate.id))}`);
      return;
    }
    // 409: ya firmé, ya no me toca, asentaron mi negativa o ya tiene todas; 404: ya no estoy en la constancia
    await modalError(res.message);
    router.refresh();
  };

  return (
    <SecretDialog<ICertificateForPerson>
      title={`Firmar constancia · ${certificate.canSign?.label ?? ""}`}
      submitLabel="Firmar"
      loading="Firmando constancia..."
      onConfirm={(values) => signMyCertificate(certificate.id, values)}
      onSuccess={(res) => res.data && onSigned(res.data, res.message)}
      onFailure={onFailure}
      onClose={onClose}
    >
      <p className="mb-2 text-sm">{certificateToSignText(certificate)}. Firmas con tu firma guardada.</p>
    </SecretDialog>
  );
}

/** Detalle de solo lectura para un firmante: leer el PDF, datos, firmas y, si le toca, Firmar. */
export default function MyCertificate({ initial, timeZone }: { initial: ICertificateForPerson; timeZone: string }) {
  const [certificate, setCertificate] = useState(initial);
  const [signing, setSigning] = useState(false);

  const onSigned = async (signed: ICertificateForPerson, message: string) => {
    setCertificate(signed);
    await modalSuccess(message);
    // Por si el back no regresó la vista completa: se vuelve a pedir
    const fresh = await findMyCertificate(signed.id);
    if (fresh.success && fresh.data) setCertificate(fresh.data);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <PendingLink href={`${TO_SIGN_PATH}?ref=certificate`} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Por firmar
        </PendingLink>
        <PageTitle title="Constancia">
          <CertificateStatusBadge status={certificate.status} requireSignatures={certificate.requireSignatures} />
          <PdfButton href={myCertificatePdfHref(certificate.id)} label="Leer constancia" primary={!certificate.canSign} />
          {certificate.canSign && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(true)}>
              <PenLine className="size-4" aria-hidden="true" />
              Firmar como {certificate.canSign.label}
            </button>
          )}
        </PageTitle>
      </div>

      {certificate.canSign && (
        <div role="status" className="alert alert-info alert-soft py-2 text-sm">
          Te toca firmar como {certificate.canSign.label}. Lee la constancia antes de firmar.
        </div>
      )}

      <ActSection title="Datos de la constancia">
        <CertificateFieldsView certificate={certificate} />
      </ActSection>

      {certificate.requireSignatures && (
        <ActSection title="Firmas">
          <ActSignatureCards signatures={certificate.signatures} timeZone={timeZone} />
        </ActSection>
      )}

      {signing && (
        <SignMyCertificateDialog
          certificate={certificate}
          onSigned={(signed, message) => void onSigned(signed, message)}
          onClose={() => setSigning(false)}
        />
      )}
    </div>
  );
}
