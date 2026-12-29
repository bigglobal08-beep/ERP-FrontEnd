"use client";

import { Clock, FileText } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Item } from "@/components/portal/PermitDetail";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  ABSENCE_ACT_ACTION_LABELS,
  ABSENCE_ACT_RESULT_LABELS,
  ABSENCE_ACT_STATUS,
  ACT_FIELD_LABELS,
  PENDING_SLOT_TEXT,
  remainingText,
  type AbsenceActStatus,
  type IAbsenceAct,
  type SignatureSlotView,
} from "@/lib/adminEmployees/absenceActs";
import { formatShortDate } from "@/lib/adminEmployees/interface";

export function ActStatusBadge({ status }: { status: AbsenceActStatus }) {
  const { label, badge } = ABSENCE_ACT_STATUS[status] ?? { label: status, badge: "badge-ghost" };
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge}`}>{label}</span>;
}

/**
 * Abre el PDF del acta en una pestaña nueva. Se pide con la sesión (route handler) y se abre como blob, igual que la
 * vista previa de Formatos. La pestaña se abre antes de esperar: si no, el navegador la bloquea. Un 503 es pasajero (no
 * se pudo leer una imagen del diseño o el PDF guardado): se ofrece reintentar.
 */
export async function openActPdf(href: string): Promise<void> {
  const tab = window.open("", "_blank");
  const response = await withLoading(fetch(href, { cache: "no-store" }).catch(() => null), "Generando PDF...");
  if (!response?.ok) {
    tab?.close();
    const message = response ? await response.text().catch(() => "") : "";
    if (response?.status === 503) {
      const retry = await modalConfirm(message || "No se pudo generar el PDF. Intenta de nuevo.", { title: "No se pudo abrir el PDF", confirmText: "Reintentar", cancelText: "Cerrar" });
      return retry ? openActPdf(href) : undefined;
    }
    await modalError(message || "No se pudo generar el PDF del acta.");
    return;
  }
  const url = URL.createObjectURL(await response.blob());
  if (tab) tab.location.href = url;
  else {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.click();
  }
  // Se libera después de que la pestaña la cargue
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function PdfButton({ href, label = "Ver PDF", primary = false }: { href: string; label?: string; primary?: boolean }) {
  return (
    <button type="button" className={`btn btn-sm ${primary ? "btn-primary" : "btn-ghost"}`} onClick={() => void openActPdf(href)}>
      <FileText className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}

/** Encabezado: trabajador, puesto, departamento y día de la falta. */
export function ActSummary({ act }: { act: IAbsenceAct }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Item label="Trabajador">
        #{act.employee.employeeNumber} {act.employeeName}
      </Item>
      <Item label="Puesto">{act.employeePosition || "—"}</Item>
      <Item label="Departamento">{act.department?.name ?? "—"}</Item>
      <Item label="Día de la falta">{formatShortDate(act.absenceDate)}</Item>
    </dl>
  );
}

const textOrDash = (value: string) => <span className="whitespace-pre-line">{value.trim() || "—"}</span>;

/** Los 5 datos del acta, de solo lectura. */
export function ActFieldsView({ act }: { act: IAbsenceAct }) {
  const { fields } = act;
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Item label={ACT_FIELD_LABELS.workplace}>{textOrDash(fields.workplace)}</Item>
      <Item label={ACT_FIELD_LABELS.schedule}>{textOrDash(fields.schedule)}</Item>
      <div className="sm:col-span-2">
        <Item label={ACT_FIELD_LABELS.noticeText}>{textOrDash(fields.noticeText)}</Item>
      </div>
      <div className="sm:col-span-2">
        <Item label={ACT_FIELD_LABELS.workerStatement}>
          {fields.workerDeclinedStatement ? <span className="badge badge-ghost badge-sm">Se negó a declarar</span> : textOrDash(fields.workerStatement)}
        </Item>
      </div>
    </dl>
  );
}

export type { SignatureSlotView };

function SlotBody({ slot, timeZone }: { slot: SignatureSlotView; timeZone: string }) {
  if (slot.refused) return <p className="text-warning font-medium">Se negó a firmar</p>;
  if (slot.signedBy) {
    return (
      <>
        {/* Fondo blanco fijo a propósito: la firma es tinta oscura sobre papel y en el tema oscuro no se vería */}
        <div className="rounded-field mb-1 flex h-16 items-center justify-center bg-white">
          {slot.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL firmada de 1 hora: no pasa por next/image
            <img src={slot.signatureUrl} alt={`Firma de ${slot.signedBy.name}`} className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-neutral-500">Sin imagen</span>
          )}
        </div>
        <p className="font-medium break-words">{slot.signedBy.name}</p>
        {slot.signedBy.position && <p className="text-base-content/60 text-xs">{slot.signedBy.position}</p>}
        {slot.signedAt && <p className="text-base-content/60 text-xs">{formatDateTimeIn(slot.signedAt, timeZone)}</p>}
      </>
    );
  }
  const who = slot.assignedTo ? [slot.assignedTo] : slot.candidates;
  return (
    <>
      <span className="badge badge-soft badge-warning badge-sm">{PENDING_SLOT_TEXT}</span>
      {who.length > 0 && (
        <p className="text-base-content/70 mt-1 text-xs break-words">
          {slot.assignedTo ? "Firma" : "Puede firmar"}: {who.map((person) => `#${person.employeeNumber} ${person.name}`).join(", ")}
        </p>
      )}
    </>
  );
}

/** Una tarjeta por casilla de firma (actas y penalizaciones). actions: botones de esa casilla (solo en la sesión de RH). */
export function ActSignatureCards<S extends SignatureSlotView>({
  signatures,
  timeZone,
  actions,
}: {
  signatures: S[];
  timeZone: string;
  actions?: (slot: S) => ReactNode;
}) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {signatures.map((slot) => (
        <li key={slot.id} className={`rounded-box border p-3 text-sm ${slot.done ? "border-base-300" : "border-warning/50"}`}>
          <p className="text-base-content/60 mb-1 text-xs font-medium">{slot.label}</p>
          <SlotBody slot={slot} timeZone={timeZone} />
          {actions && <div className="mt-2 flex flex-wrap gap-1">{actions(slot)}</div>}
        </li>
      ))}
    </ul>
  );
}

// Hora actual: solo en efectos (cuenta regresiva)
const now = () => Date.now();

/** Cuenta regresiva del plazo de audiencia (se actualiza cada 30 segundos). */
export function HearingCountdown({ act, timeZone }: { act: IAbsenceAct; timeZone: string }) {
  const [current, setCurrent] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setCurrent(now());
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!act.hearingEndsAt) return null;
  const left = current == null ? null : remainingText(act.hearingEndsAt, current);
  const ended = act.hearingEnded || (current != null && !left);
  return (
    <div role="status" className={`alert alert-soft py-2 text-sm ${ended ? "alert-success" : "alert-info"}`}>
      <Clock className="size-4 shrink-0" aria-hidden="true" />
      <span>
        {ended ? "El plazo de audiencia ya venció" : `Vence la audiencia en ${left ?? "…"}`}
        <span className="text-base-content/70"> · {formatDateTimeIn(act.hearingEndsAt, timeZone)}</span>
      </span>
    </div>
  );
}

/** Resultado de un acta concluida. */
export function ActDeterminationView({ act, timeZone }: { act: IAbsenceAct; timeZone: string }) {
  const determination = act.determination;
  if (!determination) return null;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Item label="Resultado">
        <span className={`badge badge-soft badge-sm ${determination.result === "justified" ? "badge-success" : "badge-error"}`}>
          {ABSENCE_ACT_RESULT_LABELS[determination.result]}
        </span>
      </Item>
      <Item label="Comprobante">{determination.proof || "—"}</Item>
      <Item label="Determinó">{determination.name}</Item>
      <Item label="Fecha">{formatDateTimeIn(determination.at, timeZone)}</Item>
      {determination.notes && (
        <Item label="Notas" wide>
          <span className="whitespace-pre-line">{determination.notes}</span>
        </Item>
      )}
    </dl>
  );
}

type HistoryEntry = { userId: string | null; name: string; action: string; detail: string | null; at: string };

/** Historial, lo más reciente arriba, con el detalle en gris. labels: etiqueta de cada acción (las de actas por defecto). */
export function ActHistory({
  history: entries,
  timeZone,
  labels = ABSENCE_ACT_ACTION_LABELS,
}: {
  history: HistoryEntry[];
  timeZone: string;
  labels?: Record<string, string>;
}) {
  const history = [...entries].sort((a, b) => b.at.localeCompare(a.at));
  if (!history.length) return <p className="text-base-content/60 text-sm">Sin movimientos.</p>;
  return (
    <ul className="divide-base-300 divide-y">
      {history.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="py-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">
              {labels[entry.action] ?? entry.action}
              <span className="text-base-content/70 font-normal"> · {entry.name || "Sistema"}</span>
            </span>
            <span className="text-base-content/60 text-xs">{formatDateTimeIn(entry.at, timeZone)}</span>
          </div>
          {entry.detail && <p className="text-base-content/60 text-xs break-words">{entry.detail}</p>}
        </li>
      ))}
    </ul>
  );
}

export function ActSection({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card card-border bg-base-100">
      <div className="card-body gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          {actions && <div className="flex flex-wrap gap-1">{actions}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
