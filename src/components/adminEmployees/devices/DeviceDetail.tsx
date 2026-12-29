"use client";

import { KeyRound, Pencil, PackageCheck, Repeat, UserPlus, UserRoundPen } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { findDeviceById, revealDeviceCredentials } from "@/app/actions/devices-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalError, withLoading } from "@/components/ui/modal/modal";
import {
  assigneeName,
  DEVICE_OS_LABELS,
  DEVICE_TYPE_ICONS,
  DEVICE_TYPE_LABELS,
  type IDeviceAssignment,
  type IDeviceCredentials,
  type IDeviceDetail,
  type IWaiverSignature,
} from "@/lib/adminEmployees/devices";
import { formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { editDeviceHref } from "@/lib/adminEmployees/routes";
import AssignmentDialog, { type AssignmentMode } from "./AssignmentDialog";
import { DeviceCredentialsDialog, ReturnDeviceDialog } from "./DeviceDialogs";
import DeviceStatusBadge from "./DeviceStatusBadge";
import { WaiverPanel, WaiverStatusBadge } from "./DeviceWaiver";
import WaiverSignDialog from "./WaiverSignDialog";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

/** Renglón etiqueta / valor; sin valor no se muestra. */
function Item({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="min-w-0">
      <dt className="text-base-content/60 text-xs"><IconLabel>{label}</IconLabel></dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

function Card({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="border-base-300 rounded-box border p-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {actions}
      </header>
      {children}
    </section>
  );
}

const Saved = ({ saved }: { saved: boolean }) =>
  saved ? <span className="text-base-content/70">••••••• (guardada)</span> : null;

function Person({ assignment }: { assignment: IDeviceAssignment }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className="font-medium">{assigneeName(assignment)}</span>
      {assignment.employee && <span className="text-base-content/60 text-xs">#{assignment.employee.employeeNumber}</span>}
      {assignment.externalPerson && <span className="badge badge-ghost badge-xs">Externo</span>}
    </span>
  );
}

function CurrentAssignment({ assignment, branchName }: { assignment: IDeviceAssignment; branchName: string | null }) {
  const external = assignment.externalPerson;
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Item label="Persona">
        <Person assignment={assignment} />
      </Item>
      <Item label="Desde">{formatShortDate(assignment.assignedAt)}</Item>
      {external && (
        <>
          <Item label="Puesto">{external.position}</Item>
          <Item label="Departamento (externo)">{external.department}</Item>
          <Item label="Escuela o empresa">{external.company}</Item>
          <Item label="Teléfono (externo)">{external.phone}</Item>
          <Item label="Correo (externo)">{external.email}</Item>
        </>
      )}
      <Item label="Departamento">{assignment.department?.name}</Item>
      <Item label="Sucursal">{branchName}</Item>
      <Item label="Ubicación">{assignment.location}</Item>
      <Item label="Celular">{assignment.contact.phone?.nationalNumber || assignment.contact.phone?.number}</Item>
      <Item label="Extensión">{assignment.contact.extension}</Item>
      <Item label="Correo de la empresa">{assignment.contact.email}</Item>
      <Item label="Cuenta del equipo">{assignment.accountEmail}</Item>
      <Item label="Contraseña del correo">{assignment.hasEmailPassword ? "Contraseña de correo guardada" : null}</Item>
      <Item label="PIN">{assignment.hasPin ? "PIN guardado" : null}</Item>
    </dl>
  );
}

type SignHandler = (assignment: IDeviceAssignment, signature: IWaiverSignature) => void;

function History({
  deviceId,
  history,
  timeZone,
  canUpdate,
  onSign,
}: {
  deviceId: string;
  history: IDeviceAssignment[];
  timeZone: string;
  canUpdate: boolean;
  onSign: SignHandler;
}) {
  if (!history.length) return <p className="text-base-content/60 text-sm">Todavía no se ha asignado.</p>;
  return (
    <ul className="timeline timeline-vertical timeline-compact timeline-snap-icon">
      {history.map((item, index) => (
        <li key={item.id}>
          {index > 0 && <hr />}
          <div className="timeline-middle">
            <span className={`block size-3 rounded-full ${item.returnedAt ? "bg-base-300" : "bg-success"}`} aria-hidden="true" />
          </div>
          <div className="timeline-end mb-4 text-sm">
            <Person assignment={item} />
            <span className="text-base-content/60 block text-xs">
              {formatShortDate(item.assignedAt)} – {item.returnedAt ? formatShortDate(item.returnedAt) : "actual"}
              {item.department && ` · ${item.department.name}`}
            </span>
            {item.waiver && (
              <div className="mt-1">
                <WaiverStatusBadge status={item.waiver.status} />
              </div>
            )}
            {/* La actual ya se ve arriba, en Asignación actual */}
            {item.waiver && item.returnedAt && (
              <details className="mt-2">
                <summary className="link link-hover text-xs">Ver responsiva</summary>
                <div className="mt-2">
                  <WaiverPanel
                    deviceId={deviceId}
                    assignment={item}
                    waiver={item.waiver}
                    timeZone={timeZone}
                    canUpdate={canUpdate}
                    onSign={(signature) => onSign(item, signature)}
                  />
                </div>
              </details>
            )}
          </div>
          {index < history.length - 1 && <hr />}
        </li>
      ))}
    </ul>
  );
}

/**
 * Detalle de un dispositivo: datos del equipo, asignación actual e historial. Las contraseñas nunca vienen aquí:
 * "Ver contraseñas" las pide aparte (queda en la bitácora) y se descartan al cerrar el modal.
 */
export default function DeviceDetail({
  device: initial,
  options,
  withBranches,
  today,
  timeZone,
  canUpdate,
  canSeeCredentials,
}: {
  device: IDeviceDetail;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  today: string;
  // Zona de la empresa, para la fecha y hora de las firmas
  timeZone: string;
  canUpdate: boolean;
  canSeeCredentials: boolean;
}) {
  // Firmar la responsiva regresa el detalle completo: se usa aquí sin recargar la página. Si la página trae datos
  // nuevos (asignar, editar, recoger), mandan los de la página
  const [signed, setSigned] = useState<{ from: IDeviceDetail; data: IDeviceDetail } | null>(null);
  const device = signed && signed.from === initial ? signed.data : initial;
  const setDevice = (data: IDeviceDetail) => setSigned({ from: initial, data });
  const [dialog, setDialog] = useState<AssignmentMode | "return" | null>(null);
  const [signing, setSigning] = useState<{ assignment: IDeviceAssignment; signature: IWaiverSignature } | null>(null);
  const [credentials, setCredentials] = useState<IDeviceCredentials | null>(null);
  const current = device.current;
  const retired = device.status === "retired";
  const branchName = (id: string | null) => (id ? (options.branches.find((branch) => branch.id === id)?.name ?? null) : null);
  const { specs } = device;

  const reload = async () => {
    const res = await withLoading(findDeviceById(device.id), "Cargando responsiva...");
    if (res.success && res.data) setDevice(res.data);
    else await modalError(res.message);
  };

  const onSign: SignHandler = (assignment, signature) => setSigning({ assignment, signature });

  const showCredentials = async () => {
    const res = await withLoading(revealDeviceCredentials(device.id), "Consultando contraseñas...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      return;
    }
    setCredentials(res.data);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <DynamicIcon name={DEVICE_TYPE_ICONS[device.type]} className="text-base-content/70 size-5" aria-hidden="true" />
          <span className="text-base-content/70 text-sm">{DEVICE_TYPE_LABELS[device.type]}</span>
          <DeviceStatusBadge status={device.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          {canUpdate && !current && (
            <span className={retired ? "tooltip" : ""} data-tip={retired ? "Está de baja: no se asigna" : undefined}>
              <button type="button" className="btn btn-neutral btn-sm" disabled={retired} onClick={() => setDialog("assign")}>
                <UserPlus className="size-4" aria-hidden="true" />
                Asignar
              </button>
            </span>
          )}
          {canUpdate && current && (
            <>
              <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog("reassign")}>
                <Repeat className="size-4" aria-hidden="true" />
                Reasignar
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setDialog("edit")}>
                <UserRoundPen className="size-4" aria-hidden="true" />
                Editar asignación
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setDialog("return")}>
                <PackageCheck className="size-4" aria-hidden="true" />
                Recoger
              </button>
            </>
          )}
          {canUpdate && (
            <Link href={editDeviceHref(device.id)} className="btn btn-sm">
              <Pencil className="size-4" aria-hidden="true" />
              Editar
            </Link>
          )}
          {canSeeCredentials && (
            <button type="button" className="btn btn-outline btn-sm" onClick={showCredentials}>
              <KeyRound className="size-4" aria-hidden="true" />
              Ver contraseñas
            </button>
          )}
        </div>
      </div>

      <Card title="Asignación actual">
        {current ? (
          <div className="flex flex-col gap-4">
            <CurrentAssignment assignment={current} branchName={withBranches ? branchName(current.branchId) : null} />
            {current.waiver && (
              <div className="border-base-300 border-t pt-4">
                <WaiverPanel
                  deviceId={device.id}
                  assignment={current}
                  waiver={current.waiver}
                  timeZone={timeZone}
                  canUpdate={canUpdate}
                  onSign={(signature) => onSign(current, signature)}
                />
              </div>
            )}
          </div>
        ) : (
          <p className="text-base-content/60 text-sm">Sin asignar.</p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Especificaciones">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item label="Marca">{specs.brand}</Item>
            <Item label="Modelo">{specs.model}</Item>
            <Item label="Número de serie">{specs.serialNumber}</Item>
            <Item label="IMEI">{specs.imei}</Item>
            <Item label="Valor">{specs.value === null ? null : money.format(specs.value)}</Item>
            <Item label="Fecha de compra">{specs.purchaseDate ? formatShortDate(specs.purchaseDate) : null}</Item>
            <Item label="Vencimiento de garantía">
              {specs.warrantyExpiration ? formatShortDate(specs.warrantyExpiration) : null}
            </Item>
            <Item label="Procesador">{specs.processor}</Item>
            <Item label="RAM">{specs.ram}</Item>
            <Item label="Almacenamiento">{specs.storage}</Item>
            <Item label="Sistema operativo">
              {specs.os ? [DEVICE_OS_LABELS[specs.os], specs.osVersion].filter(Boolean).join(" ") : specs.osVersion}
            </Item>
            <Item label="Id de dispositivo">{specs.deviceId}</Item>
            <Item label="Id de producto">{specs.productId}</Item>
            <Item label="Arquitectura">{specs.architecture}</Item>
            <Item label="Tarjeta de video">{specs.graphicCard}</Item>
            <Item label="Estado físico">{specs.condition}</Item>
            <Item label="Notas">{device.notes}</Item>
          </dl>
        </Card>

        <div className="flex flex-col gap-4">
          <Card title="Accesos">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Item label="Usuario administrador">{device.credentials.adminUser}</Item>
              <Item label="Contraseña del administrador">
                <Saved saved={device.credentials.hasAdminPassword} />
              </Item>
              <Item label="Usuario">{device.credentials.user}</Item>
              <Item label="Contraseña del usuario">
                <Saved saved={device.credentials.hasUserPassword} />
              </Item>
            </dl>
            {!device.credentials.adminUser &&
              !device.credentials.user &&
              !device.credentials.hasAdminPassword &&
              !device.credentials.hasUserPassword && <p className="text-base-content/60 text-sm">Sin accesos guardados.</p>}
          </Card>

          <Card title="Red">
            {device.network.length ? (
              <div className="flex flex-col gap-3">
                {device.network.map((item, index) => (
                  <dl key={index} className="border-base-300 grid gap-2 border-b pb-3 last:border-b-0 last:pb-0 sm:grid-cols-2">
                    <Item label="Descripción">{item.description ?? `Interfaz ${index + 1}`}</Item>
                    <Item label="IP">{item.ip}</Item>
                    <Item label="MAC">{item.mac}</Item>
                    <Item label="Hostname">{item.hostname}</Item>
                    <Item label="Gateway">{item.gateway}</Item>
                    <Item label="DNS">{item.dns.length ? item.dns.join(", ") : null}</Item>
                    <Item label="VLAN">{item.vlan}</Item>
                    <Item label="Puerto">{item.port}</Item>
                  </dl>
                ))}
              </div>
            ) : (
              <p className="text-base-content/60 text-sm">Sin interfaces de red.</p>
            )}
          </Card>
        </div>
      </div>

      <Card title="Historial">
        <History deviceId={device.id} history={device.history} timeZone={timeZone} canUpdate={canUpdate} onSign={onSign} />
      </Card>

      {(dialog === "assign" || dialog === "reassign" || dialog === "edit") && (
        <AssignmentDialog
          device={device}
          mode={dialog}
          options={options}
          withBranches={withBranches}
          today={today}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "return" && <ReturnDeviceDialog device={device} today={today} onClose={() => setDialog(null)} />}
      {signing && (
        <WaiverSignDialog
          device={device}
          assignment={signing.assignment}
          signature={signing.signature}
          onClose={() => setSigning(null)}
          onSigned={setDevice}
          onReload={reload}
        />
      )}
      {credentials && <DeviceCredentialsDialog name={device.name} data={credentials} onClose={() => setCredentials(null)} />}
    </div>
  );
}
