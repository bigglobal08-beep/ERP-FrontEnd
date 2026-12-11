"use client";

import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { signersText, type ISignatureSlot } from "@/lib/adminEmployees/permits";

/**
 * Casillas de firma de una incidencia, una por casilla y en orden (empleado → jefe → RH). Se reutiliza en
 * vacaciones, horas extras y las demás incidencias.
 */
export default function SignatureSlots({ signatures, timeZone }: { signatures: ISignatureSlot[]; timeZone: string }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {signatures.map((slot) => (
        <li
          key={slot.slot}
          className={`rounded-box border p-2 text-sm ${slot.status === "rejected" ? "border-error/40" : "border-base-300"}`}
        >
          <p className="text-base-content/60 mb-1 text-xs font-medium">{slot.label}</p>
          <SlotBody slot={slot} timeZone={timeZone} />
        </li>
      ))}
    </ul>
  );
}

function SlotBody({ slot, timeZone }: { slot: ISignatureSlot; timeZone: string }) {
  if (slot.status === "signed") {
    return (
      <>
        {/* Fondo blanco fijo a propósito: la firma es tinta oscura sobre papel y en el tema oscuro no se vería */}
        <div className="rounded-field mb-1 flex h-16 items-center justify-center bg-white">
          {slot.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL firmada de 1 hora: no pasa por next/image
            <img src={slot.signatureUrl} alt={`Firma de ${slot.signedBy?.name ?? slot.label}`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-neutral-500">Sin imagen</span>
          )}
        </div>
        <p className="font-medium break-words">{slot.signedBy?.name ?? "—"}</p>
        {slot.at && <p className="text-base-content/60 text-xs">{formatDateTimeIn(slot.at, timeZone)}</p>}
      </>
    );
  }
  if (slot.status === "rejected") {
    return (
      <>
        <p className="text-error font-medium break-words">Rechazó: {slot.signedBy?.name ?? "—"}</p>
        {slot.reason && <p className="text-base-content/80 break-words">{slot.reason}</p>}
        {slot.at && <p className="text-base-content/60 text-xs">{formatDateTimeIn(slot.at, timeZone)}</p>}
      </>
    );
  }
  if (slot.status === "pending") {
    return (
      <>
        <span className="badge badge-soft badge-warning badge-sm">Pendiente</span>
        {slot.signers.length > 0 && <p className="text-base-content/70 mt-1 text-xs break-words">Puede firmar: {signersText(slot)}</p>}
      </>
    );
  }
  return <span className="badge badge-soft badge-neutral badge-sm">En espera</span>;
}
