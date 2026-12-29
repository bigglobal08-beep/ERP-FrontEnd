"use client";

import type { ReactNode } from "react";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  INCIDENCE_ACTION_LABELS,
  INCIDENCE_STATUS,
  permitDuration,
  permitWhen,
  type IIncidenceHistoryEntry,
  type IncidenceStatus,
  type IPermit,
  type ISignatureSlot,
} from "@/lib/adminEmployees/permits";
import SignatureSlots from "./SignatureSlots";

export function IncidenceStatusBadge({ status }: { status: IncidenceStatus }) {
  const config = INCIDENCE_STATUS[status];
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${config.badge}`}>{config.label}</span>;
}

/** "Con goce" o "Sin goce", en gris bajo el tipo. */
export function PermitTypeCell({ type }: { type: IPermit["type"] }) {
  return (
    <>
      <span className="font-medium">{type.name}</span>
      <span className="text-base-content/60 block text-xs">{type.withPay ? "Con goce" : "Sin goce"}</span>
    </>
  );
}

export function Item({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2 sm:col-span-4" : ""}`}>
      <dt className="text-base-content/60 text-xs"><IconLabel>{label}</IconLabel></dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

/** Datos del permiso, sus casillas de firma, las acciones (actions) y el historial. Portal y vista de RH. */
export default function PermitDetail({
  permit,
  timeZone,
  actions,
  onClose,
}: {
  permit: IPermit;
  timeZone: string;
  actions?: ReactNode;
  onClose: () => void;
}) {
  return (
    <FormDialog title={`Permiso · #${permit.employee.employeeNumber} ${permit.employee.name}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Item label="Tipo">
            <PermitTypeCell type={permit.type} />
          </Item>
          <Item label="Estado">
            <IncidenceStatusBadge status={permit.status} />
          </Item>
          <Item label="Cuándo">{permitWhen(permit)}</Item>
          <Item label="Duración">{permitDuration(permit)}</Item>
          <Item label="Regreso">{formatShortDate(permit.returnDate)}</Item>
          <Item label="Departamento">{permit.department?.name ?? "—"}</Item>
          <Item label="Motivo" wide>
            {permit.reason}
          </Item>
        </dl>

        <section>
          <h3 className="mb-1 text-sm font-semibold">Firmas</h3>
          <SignatureSlots signatures={permit.signatures} timeZone={timeZone} />
        </section>

        <ConditionalRender cond={!!actions}>
          <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </ConditionalRender>

        <IncidenceHistory history={permit.history} signatures={permit.signatures} timeZone={timeZone} />
      </div>
    </FormDialog>
  );
}

/** Historial de una incidencia (más reciente primero). Lo usan los detalles de permisos, vacaciones y horas extras. */
export function IncidenceHistory({
  history,
  signatures,
  timeZone,
  createdLabel = INCIDENCE_ACTION_LABELS.created,
}: {
  history: IIncidenceHistoryEntry[];
  signatures: ISignatureSlot[];
  timeZone: string;
  // Texto de la acción "created" (horas extras: "Capturó y firmó")
  createdLabel?: string;
}) {
  const sorted = [...history].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold">Historial</h3>
      {!sorted.length ? (
        <p className="text-base-content/60 text-sm">Sin movimientos.</p>
      ) : (
        <ul className="divide-base-300 divide-y">
          {sorted.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="py-2 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium">
                  {entry.action === "created" ? createdLabel : (INCIDENCE_ACTION_LABELS[entry.action] ?? entry.action)}
                  {entry.slot && entry.action !== "created" && (
                    <span className="text-base-content/60 font-normal">
                      {" "}
                      · {signatures.find((slot) => slot.slot === entry.slot)?.label ?? entry.slot}
                    </span>
                  )}
                </span>
                <span className="text-base-content/60 text-xs">{formatDateTimeIn(entry.at, timeZone)}</span>
              </div>
              <p className="text-base-content/70 text-xs">{entry.name || "Sistema"}</p>
              {entry.reason && <p className="text-base-content/80">{entry.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
