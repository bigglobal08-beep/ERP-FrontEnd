"use client";

import { ArrowLeft, Ban, Eye, FileX, Gavel, Pencil, PenLine, Undo2, Upload, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  cancelAbsenceAct,
  findAbsenceAct,
  refuseAbsenceAct,
  removeActProofFile,
  signAbsenceActSlot,
  undoAbsenceActRefusal,
  uploadActProofFile,
} from "@/app/actions/absence-acts-actions";
import ReasonDialog from "@/components/portal/ReasonDialog";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { isOpenAct, NOT_EDITABLE_TEXT, signaturesText, type IAbsenceAct, type IActSignatureSlot } from "@/lib/adminEmployees/absenceActs";
import { DOC_URL_TTL_MS, EMPLOYEE_DOC_ACCEPT, EMPLOYEE_DOC_TYPES, formatBytes, MAX_EMPLOYEE_DOC_BYTES } from "@/lib/adminEmployees/records";
import { ABSENCE_ACTS_PATH, absenceActPdfHref } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { DetermineDialog, EditActDialog } from "./ActDialogs";
import SignHereDialog from "./SignHereDialog";
import {
  ActDeterminationView,
  ActFieldsView,
  ActHistory,
  ActSection,
  ActSignatureCards,
  ActStatusBadge,
  ActSummary,
  HearingCountdown,
  PdfButton,
} from "./ActParts";

// Hora actual, solo en manejadores de eventos (para saber si la URL del comprobante ya pudo caducar)
const now = () => Date.now();

/**
 * Detalle de RH: encabezado con el PDF, datos (editables mientras nadie firma), firmas ("Firmar aquí" y la negativa del
 * trabajador), audiencia (comprobante y determinar), determinación, historial y cancelar. Cada acción responde el acta.
 */
export default function AbsenceActDetail({
  initial,
  access,
  witnesses,
  timeZone,
}: {
  initial: IAbsenceAct;
  access: IModuleAccess;
  witnesses: number | null;
  timeZone: string;
}) {
  const router = useRouter();
  const [act, setAct] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [signing, setSigning] = useState<IActSignatureSlot | null>(null);
  // ended: el plazo ya venció al abrir (aunque la página se haya cargado antes)
  const [determining, setDetermining] = useState<{ ended: boolean } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // Cuándo se pidió la URL del comprobante (caduca en 1 hora)
  const loadedAt = useRef(0);

  useEffect(() => {
    loadedAt.current = now();
  }, []);

  const replace = (updated: IAbsenceAct) => {
    setAct(updated);
    loadedAt.current = now();
  };

  const reload = async () => {
    const res = await findAbsenceAct(act.id);
    if (!res.success || !res.data) {
      await modalError(res.message);
      return null;
    }
    replace(res.data);
    return res.data;
  };

  // Un 409 (ya cambió el estado, la falta dejó de estar activa...) se muestra y se recarga
  const failed = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    if (res.status === 409) await reload();
    else if (res.status === 403 || res.status === 404) router.refresh();
  };

  const run = async (request: Promise<ActionResponse<IAbsenceAct>>, loading: string) => {
    const res = await withLoading(request, loading);
    if (!res.success || !res.data) return failed(res);
    replace(res.data);
    void modalSuccess(res.message);
  };

  const refuse = async () => {
    const ok = await modalConfirm("Se asienta en el acta que el trabajador se negó a firmar.", {
      title: "¿El trabajador se negó a firmar?",
      confirmText: "Asentar negativa",
      danger: true,
    });
    if (ok) await run(refuseAbsenceAct(act.id), "Asentando negativa...");
  };

  const undoRefusal = async () => {
    if (await modalConfirm("El trabajador vuelve a quedar pendiente de firmar.", { title: "¿Quitar la negativa?", confirmText: "Quitar negativa" })) {
      await run(undoAbsenceActRefusal(act.id), "Quitando negativa...");
    }
  };

  const openProof = async () => {
    const tab = window.open("", "_blank");
    let url = act.proofFile?.url ?? null;
    if (!url || now() - loadedAt.current > DOC_URL_TTL_MS) {
      const fresh = await withLoading(reload(), "Cargando archivo...");
      url = fresh?.proofFile?.url ?? null;
    }
    if (!url) {
      tab?.close();
      await modalError("No se pudo abrir el archivo. Intenta de nuevo.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else window.open(url, "_blank", "noopener");
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return modalError("El archivo debe ser PDF, JPG, PNG o WebP.");
    if (file.size > MAX_EMPLOYEE_DOC_BYTES) return modalError(`El archivo pesa ${formatBytes(file.size)}. El máximo es 10 MB.`);
    if (act.proofFile) {
      const ok = await modalConfirm("Se reemplaza el archivo actual. El anterior se borra.", { title: "¿Reemplazar el comprobante?", confirmText: "Reemplazar" });
      if (!ok) return;
    }
    const formData = new FormData();
    formData.set("file", file);
    await run(uploadActProofFile(act.id, formData), "Subiendo comprobante...");
  };

  const removeProof = async () => {
    const ok = await modalConfirm("Se borra el archivo del comprobante.", { title: "¿Quitar el comprobante?", confirmText: "Quitar", danger: true });
    if (ok) await run(removeActProofFile(act.id), "Quitando comprobante...");
  };

  const pending = act.status === "pendingSignatures";
  const canUpdate = access.update;

  const slotActions = (slot: IActSignatureSlot) => {
    if (!pending || !canUpdate) return null;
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
        <PendingLink href={ABSENCE_ACTS_PATH} className="btn btn-ghost btn-sm mb-2">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Actas de inasistencia
        </PendingLink>
        <PageTitle title={`Acta · ${act.employeeName}`}>
          <ActStatusBadge status={act.status} />
          <PdfButton href={absenceActPdfHref(act.id)} />
          {access.delete && isOpenAct(act.status) && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
              <Ban className="size-4" aria-hidden="true" />
              Cancelar acta
            </button>
          )}
        </PageTitle>
      </div>

      <input ref={fileInput} type="file" accept={EMPLOYEE_DOC_ACCEPT} className="hidden" onChange={onFile} />

      <section className="card card-border bg-base-100">
        <div className="card-body p-4">
          <ActSummary act={act} />
          {act.cancellation && (
            <p className="text-sm">
              <span className="font-medium">Cancelada por {act.cancellation.name}</span>
              <span className="text-base-content/60"> · {formatDateTimeIn(act.cancellation.at, timeZone)}</span>
              <span className="text-base-content/80 block">{act.cancellation.reason}</span>
            </p>
          )}
        </div>
      </section>

      <ActSection
        title="Datos del acta"
        actions={
          act.editable && canUpdate && isOpenAct(act.status) ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </button>
          ) : null
        }
      >
        <ConditionalRender cond={!act.editable && isOpenAct(act.status)}>
          <div role="status" className="alert alert-soft py-2 text-sm">
            {NOT_EDITABLE_TEXT}.
          </div>
        </ConditionalRender>
        <ActFieldsView act={act} />
      </ActSection>

      <ActSection title={`Firmas · ${signaturesText(act)}`}>
        <ActSignatureCards signatures={act.signatures} timeZone={timeZone} actions={slotActions} />
      </ActSection>

      {act.status === "hearing" && (
        <ActSection
          title="Audiencia"
          actions={
            canUpdate ? (
              <button type="button" className="btn btn-neutral btn-sm" onClick={() =>
                  setDetermining({ ended: act.hearingEnded || (!!act.hearingEndsAt && Date.parse(act.hearingEndsAt) <= now()) })
                }>
                <Gavel className="size-4" aria-hidden="true" />
                Determinar
              </button>
            ) : null
          }
        >
          <HearingCountdown act={act} timeZone={timeZone} />
          <div>
            <p className="mb-1 text-sm font-medium">Comprobante</p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0 break-all">
                {act.proofFile ? (
                  <>
                    {act.proofFile.originalName || "Archivo"}
                    <span className="text-base-content/60">
                      {" "}
                      · {formatBytes(act.proofFile.size)} · {formatDateTimeIn(act.proofFile.uploadedAt, timeZone)}
                    </span>
                  </>
                ) : (
                  <span className="text-base-content/50">Sin comprobante</span>
                )}
              </span>
              <span className="flex flex-wrap gap-1">
                {act.proofFile && (
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => void openProof()}>
                    <Eye className="size-3.5" aria-hidden="true" />
                    Ver
                  </button>
                )}
                {canUpdate && (
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => fileInput.current?.click()}>
                    <Upload className="size-3.5" aria-hidden="true" />
                    {act.proofFile ? "Reemplazar" : "Subir archivo"}
                  </button>
                )}
                {canUpdate && act.proofFile && (
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => void removeProof()}>
                    <FileX className="size-3.5" aria-hidden="true" />
                    Quitar
                  </button>
                )}
              </span>
            </div>
          </div>
        </ActSection>
      )}

      {act.status === "concluded" && (
        <ActSection title="Determinación" actions={<PdfButton href={absenceActPdfHref(act.id)} />}>
          <ActDeterminationView act={act} timeZone={timeZone} />
        </ActSection>
      )}

      <ActSection title="Historial">
        <ActHistory history={act.history} timeZone={timeZone} />
      </ActSection>

      {editing && <EditActDialog act={act} witnesses={witnesses} onClose={() => setEditing(false)} onSaved={replace} />}
      {signing && (
        <SignHereDialog<IAbsenceAct>
          slot={signing}
          onSign={(input) => signAbsenceActSlot(act.id, signing.id, input)}
          onClose={() => setSigning(null)}
          onSigned={replace}
          onFailure={failed}
        />
      )}
      {determining && <DetermineDialog act={act} hearingEnded={determining.ended} onClose={() => setDetermining(null)} onSaved={replace} />}
      {cancelling && (
        <ReasonDialog<{ id: string }>
          title={`Cancelar acta · ${act.employeeName}`}
          required
          submitLabel="Cancelar acta"
          loading="Cancelando acta..."
          onConfirm={(reason) => cancelAbsenceAct(act.id, reason)}
          onSuccess={(res) => {
            void modalSuccess(res.message);
            void reload();
          }}
          onFailure={failed}
          onClose={() => setCancelling(false)}
        >
          <p className="mb-2 text-sm">La falta no cambia. Los avisos de firma pendientes se dan por terminados.</p>
        </ReasonDialog>
      )}
    </div>
  );
}
