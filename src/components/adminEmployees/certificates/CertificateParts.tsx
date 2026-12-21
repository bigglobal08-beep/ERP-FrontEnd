"use client";

import { Item } from "@/components/portal/PermitDetail";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import { certificateStatusView, sanctionText, type CertificateStatus, type ICertificate } from "@/lib/adminEmployees/certificates";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { certificateHref } from "@/lib/adminEmployees/routes";

export function CertificateStatusBadge({ status, requireSignatures }: { status: CertificateStatus; requireSignatures: boolean }) {
  const { label, badge } = certificateStatusView(status, requireSignatures);
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge}`}>{label}</span>;
}

/**
 * Datos de la constancia: hechos, artículo, involucrados, antecedentes (con enlace si se puede ver constancias), sanción y
 * observaciones.
 */
export function CertificateFieldsView({ certificate, canOpenBackground = false }: { certificate: ICertificate; canOpenBackground?: boolean }) {
  const { sanction } = certificate;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Item label="Empleado">
        #{certificate.employee.employeeNumber} {certificate.employeeName}
        {certificate.employeePosition && <span className="text-base-content/60 block text-xs">{certificate.employeePosition}</span>}
      </Item>
      <Item label="Departamento">{certificate.department?.name ?? "—"}</Item>
      <Item label="Fecha y hora de los hechos">
        {formatShortDate(certificate.eventDate)} {certificate.eventTime}
      </Item>
      <Item label="Artículo">{certificate.article || "—"}</Item>
      <Item label="Lugar" wide>
        {certificate.place}
      </Item>
      <Item label="Hechos" wide>
        <span className="whitespace-pre-line">{certificate.facts}</span>
      </Item>
      <Item label="Involucrados" wide>
        {certificate.involved.length ? certificate.involved.map((person) => `#${person.employeeNumber} ${person.name}`).join(", ") : "—"}
      </Item>
      <Item label="Antecedentes" wide>
        {certificate.background.length ? (
          <span className="flex flex-wrap gap-1">
            {certificate.background.map((item) => {
              const label = [formatShortDate(item.eventDate), item.article].filter(Boolean).join(" — ");
              const cancelled = item.status === "cancelled";
              const className = `badge badge-ghost badge-sm ${cancelled ? "line-through opacity-60" : ""}`;
              return canOpenBackground ? (
                <PendingLink key={item.id} href={certificateHref(item.id)} className={`${className} hover:underline`}>
                  {label}
                </PendingLink>
              ) : (
                <span key={item.id} className={className}>
                  {label}
                </span>
              );
            })}
          </span>
        ) : (
          "—"
        )}
      </Item>
      <Item label="Sanción" wide>
        {sanctionText(sanction)}
        {sanction.type === "discount" && (
          <span className="text-base-content/60 block text-xs">Se aplica en la prenómina del periodo del {formatShortDate(certificate.payrollDate)}</span>
        )}
      </Item>
      {certificate.notes && (
        <Item label="Observaciones" wide>
          <span className="whitespace-pre-line">{certificate.notes}</span>
        </Item>
      )}
    </dl>
  );
}
