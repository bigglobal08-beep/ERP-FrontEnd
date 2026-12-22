"use client";

import { Info, Save, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { assignDevice, updateDeviceAssignment } from "@/app/actions/devices-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import TopError from "@/components/ui/form/TopError";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { assigneeName, type IDevice } from "@/lib/adminEmployees/devices";
import { formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import {
  assignmentSchema,
  toAssignInput,
  toAssignmentValues,
  toUpdateAssignmentInput,
  type AssignmentSchemaInput,
  type AssignmentSchemaType,
} from "@/schemas/device.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import FieldSecret from "./FieldSecret";

type Values = AssignmentSchemaInput;

export type AssignmentMode = "assign" | "reassign" | "edit";

const KIND_OPTIONS = [
  { value: "employee", label: "Empleado" },
  { value: "external", label: "Persona externa" },
];

const TITLES: Record<AssignmentMode, string> = {
  assign: "Asignar",
  reassign: "Reasignar",
  edit: "Editar asignación",
};

// No son de un campo del modal: van arriba
const TOP_FIELDS = ["employeeId", "status"];

/** Errores del back a los campos del modal (la persona externa y el teléfono tienen otro nombre aquí). */
const toFormField = (field: string) =>
  field.replace(/^externalPerson\./, "external.").replace(/^contact\.phone\..+$/, "contact.phone");

/**
 * Asignar, reasignar (cierra la asignación actual ese mismo día) o editar la asignación actual. El empleado no se
 * cambia al editar: se reasigna; los datos de una persona externa sí se corrigen.
 */
export default function AssignmentDialog({
  device,
  mode,
  options,
  withBranches,
  today,
  onClose,
}: {
  device: IDevice;
  mode: AssignmentMode;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const current = device.current;
  const editing = mode === "edit" && current;
  const saved = { emailPassword: !!(editing && current.hasEmailPassword), pin: !!(editing && current.hasPin) };
  const methods = useZodForm(assignmentSchema(mode === "edit" ? "edit" : "assign", saved), {
    defaultValues: toAssignmentValues(mode, current),
  });
  const [topError, setTopError] = useState<string | null>(null);
  const [kind, assignedAt] = useWatch({ control: methods.control, name: ["kind", "assignedAt"] });

  const departmentOptions = options.departments.map((item) => ({ value: item.id, label: item.name }));
  const branchOptions = options.branches.map((item) => ({ value: item.id, label: item.name, hint: item.code }));
  // Quien ya firma por la empresa, para mostrar su nombre al editar
  const signerOptions = editing && current.companySigner ? [toEmployeeOption(current.companySigner)] : [];
  // Al reasignar, la fecha no puede ser anterior a la asignación actual
  const minDate = mode === "reassign" && current ? current.assignedAt : undefined;

  const onSubmit = async (values: AssignmentSchemaType) => {
    setTopError(null);
    let res;
    if (editing) {
      const changes = toUpdateAssignmentInput(values, current, device.type);
      if (!Object.keys(changes).length) {
        onClose();
        return;
      }
      res = await withLoading(updateDeviceAssignment(device.id, changes), "Guardando asignación...");
    } else {
      res = await withLoading(assignDevice(device.id, toAssignInput(values, device.type)), "Asignando dispositivo...");
    }
    if (res.success) {
      onClose();
      router.refresh();
      await modalSuccess(res.message);
      return;
    }
    if (res.status === 400 && res.fieldErrors?.length) {
      const top = res.fieldErrors.filter((error) => TOP_FIELDS.includes(error.field));
      for (const error of res.fieldErrors.filter((item) => !TOP_FIELDS.includes(item.field))) {
        methods.setError(toFormField(error.field) as never, { type: "server", message: error.message });
      }
      setTopError(top.length ? top.map((error) => error.message).join(" ") : null);
      return false;
    }
    if (res.status === 400) {
      setTopError(res.message);
      return false;
    }
    if (res.status === 409) router.refresh();
    await modalError(res.message);
    if (res.status === 403) router.refresh();
    return false;
  };

  return (
    <FormDialog title={`${TITLES[mode]} · ${device.name}`} wide onClose={onClose}>
      <TopError message={topError} />
      {mode === "reassign" && current && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          <TriangleAlert className="size-4" aria-hidden="true" />
          <span>
            La asignación de {assigneeName(current)} se cerrará el {formatShortDate(assignedAt || today)}.
          </span>
        </div>
      )}
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} className="flex flex-col gap-5">
        <section>
          {editing ? (
            <p className="mb-2 text-sm">
              <span className="text-base-content/70">Asignado a </span>
              <span className="font-medium">{assigneeName(current)}</span>
              {current.employee && (
                <span className="text-base-content/60 block text-xs">Para cambiar al empleado, reasigna el dispositivo.</span>
              )}
            </p>
          ) : (
            <FieldRadio<Values> name="kind" label="Asignar a" options={KIND_OPTIONS} variant="buttons" orientation="horizontal" />
          )}
          <ConditionalRender cond={!editing && kind === "employee"}>
            <FieldMany2one<Values>
              name="employeeId"
              label="Empleado *"
              options={[]}
              loadOptions={searchEmployeeOptions}
              allowClear
              placeholder="Busca por nombre o número"
            />
          </ConditionalRender>
          <ConditionalRender cond={kind === "external"}>
            <FormGroup md={2}>
              <FieldText<Values> name="external.firstName" label="Nombre *" maxLength={100} />
              <FieldText<Values> name="external.lastName" label="Apellido *" maxLength={100} />
              <FieldText<Values> name="external.position" label="Puesto *" maxLength={100} />
              <FieldText<Values> name="external.department" label="Departamento *" maxLength={100} />
              <FieldText<Values> name="external.company" label="Escuela o empresa" maxLength={100} />
              <FieldText<Values> name="external.phone" label="Teléfono" maxLength={30} inputMode="tel" />
              <FieldText<Values> name="external.email" label="Correo" maxLength={120} inputMode="email" />
            </FormGroup>
          </ConditionalRender>
        </section>

        <FormGroup title="Responsiva" md={2}>
          <FieldMany2one<Values>
            name="companySignerId"
            label="Firma por la empresa"
            options={signerOptions}
            loadOptions={searchEmployeeOptions}
            allowClear
            placeholder="Busca por nombre o número"
            info={
              editing
                ? "Empleado que firma la responsiva por la empresa (entrega y devolución). No puede ser quien recibe el equipo."
                : "Empleado que firma la responsiva por la empresa (entrega y devolución). Si lo dejas vacío, firma el empleado ligado a tu usuario. No puede ser quien recibe el equipo."
            }
          />
        </FormGroup>

        <FormGroup title="Dónde" md={2}>
          <ConditionalRender cond={departmentOptions.length > 0}>
            <FieldMany2one<Values>
              name="departmentId"
              label="Departamento"
              options={departmentOptions}
              allowClear
              placeholder="Sin departamento"
            />
          </ConditionalRender>
          <ConditionalRender cond={withBranches && branchOptions.length > 0}>
            <FieldMany2one<Values>
              name="branchId"
              label="Sucursal"
              options={branchOptions}
              allowClear
              placeholder="Sin sucursal"
            />
          </ConditionalRender>
          <FieldText<Values> name="location" label="Ubicación" maxLength={150} placeholder="Ej. Recepción, oficina 2" />
          <ConditionalRender cond={!editing}>
            <FieldDate<Values>
              name="assignedAt"
              label="Fecha"
              max={today}
              min={minDate}
              placeholder={`Hoy (${formatShortDate(today)})`}
              info={mode === "reassign" ? "No puede ser futura ni anterior a la asignación actual." : "No puede ser futura."}
            />
          </ConditionalRender>
        </FormGroup>

        <section>
          <FormGroup title="Contacto" md={2}>
            <ConditionalRender cond={device.type === "cellphone"}>
              <FieldText<Values> name="contact.phone" label="Celular" maxLength={30} inputMode="tel" hint="10 dígitos" />
            </ConditionalRender>
            <ConditionalRender cond={device.type === "ipPhone"}>
              <FieldText<Values> name="contact.extension" label="Extensión" maxLength={20} inputMode="numeric" />
            </ConditionalRender>
            <FieldText<Values> name="contact.email" label="Correo de la empresa" maxLength={120} inputMode="email" />
          </FormGroup>
          <p className="text-base-content/60 mt-1 flex items-start gap-1.5 text-xs">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Al Directorio solo llegan las asignaciones actuales de dispositivos activos: el celular aporta el número, el teléfono
            IP la extensión y cualquier dispositivo el correo de la empresa.
          </p>
        </section>

        <FormGroup title="Cuenta del equipo" md={2}>
          <FieldText<Values>
            name="accountEmail"
            label="Cuenta"
            maxLength={120}
            inputMode="email"
            autoComplete="off"
            info="Cuenta configurada en el equipo (Gmail, Apple ID...)."
          />
          <FieldSecret<Values>
            name="emailPassword"
            modeName="emailPasswordMode"
            label="Contraseña del correo"
            saved={saved.emailPassword}
            maxLength={200}
          />
          <FieldSecret<Values> name="pin" modeName="pinMode" label="PIN" saved={saved.pin} maxLength={20} />
        </FormGroup>

        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-neutral btn-sm">
            <Save className="size-4" aria-hidden="true" />
            {mode === "edit" ? "Guardar" : TITLES[mode]}
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}
