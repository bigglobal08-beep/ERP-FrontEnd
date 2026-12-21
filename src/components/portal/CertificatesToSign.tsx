"use client";

import { Eye, Inbox, PenLine } from "lucide-react";
import { useState } from "react";
import { PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { CertificateStatusBadge } from "@/components/adminEmployees/certificates/CertificateParts";
import { modalSuccess } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { certificateSignaturesText, type ICertificateForPerson } from "@/lib/adminEmployees/certificates";
import { myCertificateHref, myCertificatePdfHref } from "@/lib/portal/interface";
import { certificateToSignText, SignMyCertificateDialog } from "./MyCertificate";

/** Pestaña Constancias de Por firmar: las que me toca firmar ahora. Al firmar, sale de la bandeja. */
export default function CertificatesToSign({ certificates, error }: { certificates: ICertificateForPerson[]; error: string | null }) {
  const [done, setDone] = useState<string[]>([]);
  const [signing, setSigning] = useState<ICertificateForPerson | null>(null);
  const rows = certificates.filter((certificate) => !done.includes(certificate.id));

  if (error) {
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        {error}
      </div>
    );
  }

  return (
    <>
      {!rows.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-10 text-sm">
          <Inbox className="size-8" aria-hidden="true" />
          No tienes constancias por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((certificate) => (
            <li key={certificate.id} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 font-semibold break-words">{certificateToSignText(certificate)}</p>
                  <CertificateStatusBadge status={certificate.status} requireSignatures={certificate.requireSignatures} />
                </div>
                <p className="text-base-content/60 text-xs">
                  {certificate.department?.name ?? "Sin departamento"} · Firmas: {certificateSignaturesText(certificate)}
                </p>
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <PdfButton href={myCertificatePdfHref(certificate.id)} label="Leer constancia" />
                  <PendingLink href={myCertificateHref(certificate.id)} className="btn btn-ghost btn-sm">
                    <Eye className="size-4" aria-hidden="true" />
                    Ver
                  </PendingLink>
                  {certificate.canSign && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setSigning(certificate)}>
                      <PenLine className="size-4" aria-hidden="true" />
                      Firmar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {signing && (
        <SignMyCertificateDialog
          certificate={signing}
          onSigned={(signed, message) => {
            setDone((list) => [...list, signed.id]);
            void modalSuccess(message);
          }}
          onClose={() => setSigning(null)}
        />
      )}
    </>
  );
}
