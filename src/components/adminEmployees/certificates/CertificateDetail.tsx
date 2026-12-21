"use client";

import { ArrowLeft, Ban, PenLine, Undo2, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  cancelCertificate,
  findCertificate,
  refuseCertificate,
  signCertificateSlot,
  undoCertificateRefusal,
} from "@/app/actions/certificates-actions";
import ReasonDialog from "@/components/portal/ReasonDialog";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  CANCEL_CERTIFICATE_TEXT,
  CERTIFICATE_ACTION_LABELS,
  certificateSignaturesText,
  type CertificateSlot,
  type ICertificate,
} from "@/lib/adminEmployees/certificates";
import { CERTIFICATES_PATH, certificatePdfHref } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { ActHistory, ActSection, ActSignatureCards, PdfButton } from "../absenceActs/ActParts";
import SignHereDialog from "../absenceActs/SignHereDialog";
import { CertificateFieldsView, CertificateStatusBadge } from "./CertificateParts";

/**
 * Detalle de RH: encabezado con el PDF y cancelar, datos, firmas (solo si lleva; "Firmar aquí" y la negativa del
 * empleado) e historial. Cada acción responde la constancia.
 */
export default function CertificateDetail({ initial, access, timeZone }: { initial: ICertificate; access: IModuleAccess; timeZone: string }) {
  const router = useRouter();
  const [certificate, setCertificate] = useState(initial);
  const [signing, setSigning] = useState<CertificateSlot | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const reload = async () => {
    const res = await findCertificate(certificate.id);
    if (!res.success || !res.data) return modalError(res.message);
    setCertificate(res.data);
  };

  // Un 409 (ya cambió el estado) se muestra y se recarga
  const failed = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    if (res.status === 409) await reload();
    else if (res.status === 403 || res.status === 404) router.refresh();
  };

  const run = async (request: Promise<ActionResponse<ICertificate>>, loading: string) => {
    const res = await withLoading(request, loading);
    if (!res.success || !res.data) return failed(res);
    setCertificate(res.data);
    void modalSuccess(res.message);
  };

  const refuse = async () => {
    const ok = await modalConfirm("Se asienta en la constancia que el empleado se negó a firmar.", {
      title: "¿El empleado se negó a firmar?",
      confirmText: "Asentar negativa",
      danger: true,
    });
    if (ok) await run(refuseCertificate(certificate.id), "Asentando negativa...");
  };

  const undoRefusal = async () => {
    if (await modalConfirm("El empleado vuelve a quedar pendiente de firmar.", { title: "¿Quitar la negativa?", confirmText: "Quitar negativa" })) {
      await run(undoCertificateRefusal(certificate.id), "Quitando negativa...");
    }
  };

  const pending = certificate.status === "pendingSignatures";
  const canCancel = access.delete && certificate.status !== "cancelled" && !certificate.periodClosed;

  const slotActions = (slot: CertificateSlot) => {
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
        <PendingLink href={CERTIFICATES_PATH} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Constancias
        </PendingLink>
        <PageTitle title={`Constancia · ${certificate.employeeName}`}>
          <CertificateStatusBadge status={certificate.status} requireSignatures={certificate.requireSignatures} />
          <PdfButton href={certificatePdfHref(certificate.id)} />
          {canCancel && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
              <Ban className="size-4" aria-hidden="true" />
              Cancelar constancia
            </button>
          )}
        </PageTitle>
      </div>

      <ConditionalRender cond={certificate.periodClosed && certificate.status !== "cancelled"}>
        <div role="status" className="alert alert-soft py-2 text-sm">
          La prenómina de algún día de la constancia ya se cerró: ya no se puede cancelar.
        </div>
      </ConditionalRender>

      <ActSection title="Datos de la constancia">
        <CertificateFieldsView certificate={certificate} canOpenBackground />
        {certificate.cancellation && (
          <p className="text-sm">
            <span className="font-medium">Cancelada por {certificate.cancellation.name}</span>
            <span className="text-base-content/60"> · {formatDateTimeIn(certificate.cancellation.at, timeZone)}</span>
            <span className="text-base-content/80 block">{certificate.cancellation.reason}</span>
          </p>
        )}
      </ActSection>

      <ConditionalRender cond={certificate.requireSignatures}>
        <ActSection title={`Firmas · ${certificateSignaturesText(certificate)}`}>
          <ActSignatureCards signatures={certificate.signatures} timeZone={timeZone} actions={slotActions} />
        </ActSection>
      </ConditionalRender>

      <ActSection title="Historial">
        <ActHistory history={certificate.history} timeZone={timeZone} labels={CERTIFICATE_ACTION_LABELS} />
      </ActSection>

      {signing && (
        <SignHereDialog<ICertificate>
          slot={signing}
          onSign={(input) => signCertificateSlot(certificate.id, signing.id, input)}
          onClose={() => setSigning(null)}
          onSigned={setCertificate}
          onFailure={failed}
        />
      )}
      {cancelling && (
        <ReasonDialog<{ id: string }>
          title={`Cancelar constancia · ${certificate.employeeName}`}
          required
          submitLabel="Cancelar constancia"
          loading="Cancelando constancia..."
          onConfirm={(reason) => cancelCertificate(certificate.id, reason)}
          onSuccess={(res) => {
            void modalSuccess(res.message);
            void reload();
          }}
          onFailure={failed}
          onClose={() => setCancelling(false)}
        >
          <div role="alert" className="alert alert-soft alert-warning mb-2 py-2 text-sm">
            {CANCEL_CERTIFICATE_TEXT}.
          </div>
        </ReasonDialog>
      )}
    </div>
  );
}
