"use client";

import { Inbox, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fetchDeviceWaiversToSign, signMyDeviceWaiver } from "@/app/actions/portal-actions";
import { PdfButton } from "@/components/adminEmployees/absenceActs/ActParts";
import { WaiverStatusBadge } from "@/components/adminEmployees/devices/DeviceWaiver";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IMyWaiver, WaiverSlot } from "@/lib/adminEmployees/devices";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { isMissingSignature } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { MY_SIGNATURE_PATH, myDeviceWaiverPdfHref, TO_SIGN_PATH } from "@/lib/portal/interface";
import SecretDialog from "./SecretDialog";

type Signing = { waiver: IMyWaiver; slot: WaiverSlot; label: string };

/** Marca, modelo y serie del equipo. */
const deviceText = (device: IMyWaiver["device"]) =>
  [[device.brand, device.model].filter(Boolean).join(" "), device.serialNumber && `Serie ${device.serialNumber}`]
    .filter(Boolean)
    .join(" · ");

/**
 * Pestaña Responsivas de Por firmar: las responsivas de equipo que me toca firmar (como quien recibe o como quien firma
 * por la empresa). Se firma con NIP o contraseña y la firma guardada; al firmar se vuelve a pedir la lista.
 */
export default function DeviceWaiversToSign({ waivers, error }: { waivers: IMyWaiver[]; error: string | null }) {
  const router = useRouter();
  const [rows, setRows] = useState(waivers);
  const [listError, setListError] = useState(error);
  const [signing, setSigning] = useState<Signing | null>(null);

  const reload = async () => {
    const res = await withLoading(fetchDeviceWaiversToSign(), "Cargando responsivas...");
    if (res.success) {
      setRows(res.data ?? []);
      setListError(null);
    } else setListError(res.message);
  };

  const onSigned = async (message: string) => {
    await reload();
    await modalSuccess(message);
  };

  const onFailure = async (res: ActionResponse<IMyWaiver>) => {
    if (isMissingSignature(res)) {
      const go = await modalConfirm(`${res.message}. Regístrala en Mi firma y después regresa a firmar la responsiva.`, {
        title: "Falta tu firma",
        confirmText: "Ir a Mi firma",
        cancelText: "Ahora no",
      });
      if (go) router.push(`${MY_SIGNATURE_PATH}?back=${encodeURIComponent(`${TO_SIGN_PATH}?ref=deviceWaiver`)}`);
      return;
    }
    // 409: ya no me toca o ya se firmó; 404: ya no estoy en ella
    await modalError(res.message);
    await reload();
  };

  if (listError) {
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        {listError}
      </div>
    );
  }

  return (
    <>
      {!rows.length ? (
        <div className="text-base-content/60 flex flex-col items-center gap-2 py-10 text-sm">
          <Inbox className="size-8" aria-hidden="true" />
          No tienes responsivas por firmar.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((waiver) => (
            <li key={waiver.assignmentId} className="card card-border bg-base-100">
              <div className="card-body gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{waiver.device.name}</p>
                    {deviceText(waiver.device) && <p className="text-base-content/70 text-sm">{deviceText(waiver.device)}</p>}
                  </div>
                  <WaiverStatusBadge status={waiver.status} />
                </div>
                <p className="text-base-content/60 text-xs">
                  Recibe: {waiver.receiver || "—"} · Asignado el {formatShortDate(waiver.assignedAt)}
                  {waiver.returnedAt && ` · Recogido el ${formatShortDate(waiver.returnedAt)}`}
                </p>
                <div className="card-actions mt-1 flex-wrap justify-end">
                  <PdfButton href={myDeviceWaiverPdfHref(waiver.assignmentId)} />
                  {waiver.toSign.map(({ slot, label }) => (
                    <button key={slot} type="button" className="btn btn-primary btn-sm" onClick={() => setSigning({ waiver, slot, label })}>
                      <PenLine className="size-4" aria-hidden="true" />
                      Firmar: {label}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {signing && (
        <SecretDialog<IMyWaiver>
          title={`Firmar responsiva · ${signing.label}`}
          submitLabel="Firmar"
          loading="Firmando responsiva..."
          onConfirm={(values) => signMyDeviceWaiver(signing.waiver.assignmentId, signing.slot, values)}
          onSuccess={(res) => void onSigned(res.message)}
          onFailure={onFailure}
          onClose={() => setSigning(null)}
        >
          <p className="mb-2 text-sm">
            Responsiva de {signing.waiver.device.name}: firmas como “{signing.label}” con tu firma guardada. Lee el PDF antes de
            firmar.
          </p>
        </SecretDialog>
      )}
    </>
  );
}
