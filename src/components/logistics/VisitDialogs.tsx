"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { createVisit, moveVisit, updateVisit } from "@/app/actions/logistics-actions";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import { VISIT_PRIORITY_LABELS, type ILogisticsOptions, type IVisit, type VisitAction, type VisitInput, type VisitPriority } from "@/lib/logistics/interface";
import { todayMx } from "@/lib/logistics/routes";

export type VisitDialog = { action: VisitAction | "edit"; visit: IVisit } | { action: "create" } | null;

const TITLES: Record<VisitAction, string> = {
  schedule: "Programar",
  start: "Salir a ruta",
  finish: "Realizada",
  fail: "No realizada",
  cancel: "Cancelar la visita",
};

/** Diálogos de Logística: solicitar, editar, programar y avanzar. La página decide cuál está abierto. */
export default function VisitDialogs({
  dialog,
  options,
  branches,
  branchId,
  onClose,
}: {
  dialog: VisitDialog;
  options: ILogisticsOptions;
  branches: { id: string; name: string }[];
  /** Sucursal que se propone al solicitar. */
  branchId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  if (!dialog) return null;
  /** Regresa el error para mostrarlo en el diálogo; si salió bien, lo cierra. */
  const run = async (action: Promise<ActionResponse<unknown>>): Promise<string | null> => {
    const res = await withLoading(action, "Guardando...");
    if (!res.success) return res.fieldErrors?.[0]?.message ?? res.message;
    toast.success(res.message);
    onClose();
    router.refresh();
    return null;
  };
  if (dialog.action === "create") return <VisitForm branches={branches} branchId={branchId} onSave={(body) => run(createVisit(body))} onClose={onClose} />;
  const { visit, action } = dialog;
  if (action === "edit") return <VisitForm visit={visit} branches={branches} branchId={visit.branchId} onSave={(body) => run(updateVisit(visit.id, body))} onClose={onClose} />;
  const save = (body: Record<string, string | null>) => run(moveVisit(visit.id, action, body));
  if (action === "schedule") return <ScheduleDialog visit={visit} options={options} onSave={save} onClose={onClose} />;
  return <StepDialog visit={visit} action={action} onSave={save} onClose={onClose} />;
}

function Field({ label, required = false, children }: { label: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">
        {label}
        {required ? " *" : ""}
      </span>
      {children}
    </label>
  );
}

/** Formulario con sus botones y el error abajo. */
function DialogForm({ button, danger = false, onSubmit, onClose, children }: { button: string; danger?: boolean; onSubmit: () => Promise<string | null>; onClose: () => void; children: ReactNode }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const message = await onSubmit();
    if (message !== null) {
      setError(message);
      setSaving(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {children}
      {error && (
        <p role="alert" className="text-error text-sm">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Regresar
        </button>
        <button type="submit" className={`btn btn-sm ${danger ? "btn-error" : "btn-primary"}`} disabled={saving}>
          {button}
        </button>
      </div>
    </form>
  );
}

const PRIORITIES = Object.entries(VISIT_PRIORITY_LABELS) as [VisitPriority, string][];
function PrioritySelect({ value, onChange }: { value: VisitPriority; onChange: (value: VisitPriority) => void }) {
  return (
    <Field label="Prioridad">
      <select className="select select-sm w-full" value={value} onChange={(event) => onChange(event.target.value as VisitPriority)}>
        {PRIORITIES.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function VisitForm({
  visit,
  branches,
  branchId,
  onSave,
  onClose,
}: {
  visit?: IVisit;
  branches: { id: string; name: string }[];
  branchId: string;
  onSave: (body: VisitInput) => Promise<string | null>;
  onClose: () => void;
}) {
  const [values, setValues] = useState<VisitInput>(() => ({
    channel: visit?.channel ?? "delivery",
    type: visit?.type === "parcel" ? "parcel" : "errand",
    branchId,
    destination: {
      name: visit?.destination.name ?? "",
      contact: visit?.destination.contact ?? "",
      phone: visit?.destination.phone ?? "",
      address: visit?.destination.address ?? "",
    },
    description: visit?.description ?? "",
    dueDate: visit?.dueDate ?? "",
    priority: visit?.priority ?? "normal",
    notes: visit?.notes ?? "",
  }));
  const set = (part: Partial<VisitInput>) => setValues((current) => ({ ...current, ...part }));
  const place = (part: Partial<VisitInput["destination"]>) => setValues((current) => ({ ...current, destination: { ...current.destination, ...part } }));
  const pickup = values.channel === "pickup";
  const submit = async () => {
    if (values.destination.name.trim().length < 2) return "Escribe a dónde se va.";
    if (values.description.trim().length < 3) return pickup ? "Escribe qué se recoge." : "Escribe qué se lleva.";
    return onSave(values);
  };
  return (
    <FormDialog title={visit ? `Editar ${visit.folio}` : "Solicitar visita"} wide persistent onClose={onClose}>
      <DialogForm button={visit ? "Guardar" : "Solicitar"} onSubmit={submit} onClose={onClose}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="¿Qué se necesita?">
            <select className="select select-sm w-full" value={values.channel} onChange={(event) => set({ channel: event.target.value as VisitInput["channel"] })}>
              <option value="delivery">Llevar algo</option>
              <option value="pickup">Recoger algo</option>
            </select>
          </Field>
          <Field label="Tipo">
            <select className="select select-sm w-full" value={values.type} onChange={(event) => set({ type: event.target.value as VisitInput["type"] })}>
              <option value="errand">Mandadito</option>
              <option value="parcel">Paquetería interna</option>
            </select>
          </Field>
          <Field label={pickup ? "¿Dónde se recoge?" : "¿A dónde se lleva?"} required>
            <input className="input input-sm w-full" maxLength={160} value={values.destination.name} placeholder="Persona, empresa o sucursal" onChange={(event) => place({ name: event.target.value })} />
          </Field>
          <Field label="Domicilio">
            <input className="input input-sm w-full" maxLength={300} value={values.destination.address} onChange={(event) => place({ address: event.target.value })} />
          </Field>
          <Field label="Contacto">
            <input className="input input-sm w-full" maxLength={120} value={values.destination.contact} onChange={(event) => place({ contact: event.target.value })} />
          </Field>
          <Field label="Teléfono">
            <input type="tel" className="input input-sm w-full" maxLength={30} value={values.destination.phone} onChange={(event) => place({ phone: event.target.value })} />
          </Field>
        </div>
        <Field label={pickup ? "¿Qué se recoge?" : "¿Qué se lleva?"} required>
          <textarea className="textarea textarea-sm w-full" rows={2} maxLength={1000} value={values.description} onChange={(event) => set({ description: event.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="¿Para cuándo?">
            <input type="date" className="input input-sm w-full" value={values.dueDate} onChange={(event) => set({ dueDate: event.target.value })} />
          </Field>
          <PrioritySelect value={values.priority} onChange={(priority) => set({ priority })} />
          {branches.length > 1 && (
            <Field label="Sucursal">
              <select className="select select-sm w-full" value={values.branchId} onChange={(event) => set({ branchId: event.target.value })}>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <Field label="Notas">
          <input className="input input-sm w-full" maxLength={1000} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
        </Field>
      </DialogForm>
    </FormDialog>
  );
}

type Resources = { driverId: string | null; vehicleId: string | null };

function ScheduleDialog({ visit, options, onSave, onClose }: { visit: IVisit; options: ILogisticsOptions; onSave: (body: Record<string, string | null>) => Promise<string | null>; onClose: () => void }) {
  const [today] = useState(todayMx);
  const initialDate = visit.scheduledDate && visit.scheduledDate >= today && visit.status === "scheduled" ? visit.scheduledDate : today;
  const [values, setValues] = useState({
    scheduledDate: initialDate,
    timeFrom: visit.timeFrom ?? "",
    timeTo: visit.timeTo ?? "",
    priority: visit.priority,
    notes: visit.notes ?? "",
    reason: "",
  });
  const set = (part: Partial<typeof values>) => setValues((current) => ({ ...current, ...part }));
  // Con Flota, choferes y vehículos son los registrados ahí. Uno anterior que ya no está disponible se vuelve a elegir
  const drivers: Many2oneOption[] = options.drivers.map((driver) => ({ value: driver.id, label: driver.name, hint: driver.detail ?? undefined }));
  const vehicles: Many2oneOption[] = options.vehicles.map((vehicle) => ({ value: vehicle.id, label: vehicle.label }));
  const currentDriver = (options.fleet ? visit.driver?.fleetId : visit.driver?.id) ?? null;
  const currentVehicle = (options.fleet ? visit.vehicle?.id : visit.vehicle?.label) ?? null;
  const resources = useForm<Resources>({
    defaultValues: {
      driverId: drivers.some((driver) => driver.value === currentDriver) ? currentDriver : null,
      vehicleId: options.fleet && !vehicles.some((vehicle) => vehicle.value === currentVehicle) ? null : currentVehicle,
    },
  });
  const driverId = useWatch({ control: resources.control, name: "driverId" });
  const chosen = options.drivers.find((driver) => driver.id === driverId);
  const moved =
    visit.status === "scheduled" &&
    (values.scheduledDate !== visit.scheduledDate || values.timeFrom !== (visit.timeFrom ?? "") || values.timeTo !== (visit.timeTo ?? ""));
  const submit = async () => {
    if (!values.scheduledDate) return "Elige la fecha.";
    if (values.timeFrom && values.timeTo && values.timeTo <= values.timeFrom) return "La hora final debe ser después de la inicial.";
    if (moved && values.reason.trim().length < 3) return "Escribe por qué se reprograma.";
    const picked = resources.getValues();
    return onSave({
      ...values,
      driverId: picked.driverId || null,
      // Sin Flota, el vehículo es texto
      vehicleId: options.fleet ? picked.vehicleId || null : null,
      vehicle: options.fleet ? null : picked.vehicleId || null,
    });
  };
  return (
    <FormDialog title={`${visit.status === "pending" ? "Programar" : "Reprogramar"} ${visit.folio}`} onClose={onClose}>
      <DialogForm button={visit.status === "pending" ? "Programar" : "Guardar"} onSubmit={submit} onClose={onClose}>
        <p className="text-sm">
          <strong>{visit.destination.name}</strong>
          {visit.dueDate && <span className="text-base-content/70"> · para el {visit.dueDate.split("-").reverse().join("/")}</span>}
        </p>
        {visit.trip && (
          <p className="text-base-content/70 text-sm">
            Va en el viaje {visit.trip.folio} de Flota ({[visit.trip.plannedDate.split("-").reverse().join("/"), visit.trip.driver, visit.trip.vehicle].filter(Boolean).join(" · ")}).
          </p>
        )}
        {visit.status === "not_done" && <p className="text-base-content/70 text-sm">No se realizó: {visit.notDoneReason}</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fecha" required>
            <input type="date" min={today} className="input input-sm w-full" value={values.scheduledDate} onChange={(event) => set({ scheduledDate: event.target.value })} />
          </Field>
          <Field label="Desde">
            <input type="time" className="input input-sm w-full" value={values.timeFrom} onChange={(event) => set({ timeFrom: event.target.value })} />
          </Field>
          <Field label="Hasta">
            <input type="time" className="input input-sm w-full" value={values.timeTo} onChange={(event) => set({ timeTo: event.target.value })} />
          </Field>
        </div>
        <FormProvider {...resources}>
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldMany2one<Resources>
              name="vehicleId"
              label="Vehículo"
              options={vehicles}
              allowClear
              allowCreate={!options.fleet}
              placeholder={options.fleet ? "Buscar en Flota" : "Ej. NP300 blanca"}
              hint={options.fleet && !options.vehicles.length ? "No hay vehículos activos en Flota" : undefined}
              // Propone al chofer habitual si aún no hay uno
              onChange={(value, form) => {
                const usual = options.vehicles.find((vehicle) => vehicle.id === value)?.driverId;
                if (usual && !form.getValues("driverId") && drivers.some((driver) => driver.value === usual)) form.setValue("driverId", usual);
              }}
            />
            <FieldMany2one<Resources>
              name="driverId"
              label="Chofer"
              options={drivers}
              hintInListOnly
              allowClear
              placeholder={options.fleet ? "Buscar en Flota" : "Buscar usuario"}
              hint={options.fleet && !options.drivers.length ? "No hay choferes activos en Flota" : undefined}
            />
          </div>
        </FormProvider>
        {chosen && !chosen.hasUser && (
          <p role="note" className="alert alert-warning alert-soft py-2 text-sm">{`${chosen.name} no está ligado a un usuario del ERP: no la verá en Mis entregas. Se liga en Flota › Choferes.`}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <PrioritySelect value={values.priority} onChange={(priority) => set({ priority })} />
        </div>
        <Field label="Notas para el chofer">
          <input className="input input-sm w-full" maxLength={1000} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
        </Field>
        {moved && (
          <Field label="¿Por qué se reprograma?" required>
            <input className="input input-sm w-full" maxLength={300} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
          </Field>
        )}
      </DialogForm>
    </FormDialog>
  );
}

function StepDialog({ visit, action, onSave, onClose }: { visit: IVisit; action: Exclude<VisitAction, "schedule">; onSave: (body: Record<string, string | null>) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState(action === "finish" && visit.channel === "delivery" ? (visit.destination.contact ?? "") : "");
  const [text, setText] = useState("");
  const shipment = visit.source?.kind === "shipment";
  const asksReason = action === "fail" || action === "cancel";
  // Lo que se recoge de una orden o devolución no se cierra aquí: solo se marca que ya lo traen
  const collecting = action === "finish" && visit.channel === "pickup" && !!visit.source;
  const title = collecting ? "Ya se recogió" : TITLES[action];
  const submit = async () => {
    if (asksReason && text.trim().length < 3) return "Escribe el motivo.";
    if (action === "finish" && shipment && name.trim().length < 2) return "Escribe quién recibió.";
    return onSave(asksReason ? { reason: text } : action === "finish" ? { receivedByName: name, notes: text } : {});
  };
  return (
    <FormDialog title={`${title} · ${visit.folio}`} onClose={onClose}>
      <DialogForm button={title} danger={asksReason} onSubmit={submit} onClose={onClose}>
        <p className="text-sm">
          <strong>{visit.destination.name}</strong>
          {visit.driver && <span className="text-base-content/70"> · {[visit.driver.name, visit.vehicle?.label].filter(Boolean).join(" · ")}</span>}
        </p>
        {action === "start" && !visit.driver && <p className="text-warning text-sm">Falta asignar el chofer: prográmala primero.</p>}
        {action === "start" && shipment && <p className="text-base-content/70 text-sm">El envío {visit.source?.folio} queda embarcado y su mercancía sale del almacén.</p>}
        {action === "fail" && shipment && <p className="text-base-content/70 text-sm">La mercancía regresa a Embarque y la visita queda lista para reprogramarse.</p>}
        {collecting && (
          <p className="text-base-content/70 text-sm">
            Sigue en ruta y queda realizada al {visit.source?.kind === "purchase" ? "recibir en Compras" : "registrar la devolución en su envío"}.
          </p>
        )}
        {action === "finish" && (
          <Field label={visit.channel === "pickup" ? "¿Quién entregó?" : "¿Quién recibió?"} required={shipment}>
            <input className="input input-sm w-full" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
        )}
        {(asksReason || action === "finish") && (
          <Field label={asksReason ? "Motivo" : "Comentarios"} required={asksReason}>
            <textarea className="textarea textarea-sm w-full" rows={2} maxLength={300} value={text} onChange={(event) => setText(event.target.value)} />
          </Field>
        )}
      </DialogForm>
    </FormDialog>
  );
}
