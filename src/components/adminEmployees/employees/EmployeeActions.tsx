"use client";

import { KeyRound, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { rehireEmployee, resetEmployeeAccess, terminateEmployee } from "@/app/actions/employees-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate, TERMINATION_TYPE_LABELS, type IEmployee, type TerminationType } from "@/lib/adminEmployees/interface";
import {
  rehireSchema,
  terminateSchema,
  type RehireSchemaInput,
  type RehireSchemaType,
  type TerminateSchemaInput,
  type TerminateSchemaType,
} from "@/schemas/employee.schema";
import { NipDialog } from "./EmployeeForm";

const TERMINATION_OPTIONS = (Object.keys(TERMINATION_TYPE_LABELS) as TerminationType[]).map((type) => ({
  value: type,
  label: TERMINATION_TYPE_LABELS[type],
}));

/** Baja: fecha, tipo y motivo. Un 409 (es líder o aprobador) se muestra tal cual: hay que asignar a otra persona. */
function TerminateDialog({ employee, onClose }: { employee: IEmployee; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(terminateSchema, {
    defaultValues: { date: "", type: undefined as unknown as TerminationType, reason: "" },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: TerminateSchemaType) => {
    const ok = await modalConfirm(`${employee.fullName} ya no podrá entrar al sistema y se cerrarán sus sesiones.`, {
      title: "¿Dar de baja al empleado?",
      confirmText: "Dar de baja",
    });
    if (!ok) return false;
    const res = await withLoading(terminateEmployee(employee.id, values), "Dando de baja...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    toast.success(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={`Baja de #${employee.employeeNumber} ${employee.fullName}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<TerminateSchemaInput> name="date" label="Fecha de baja *" />
        <FieldSelect<TerminateSchemaInput> name="type" label="Tipo *" options={TERMINATION_OPTIONS} placeholder="Elige el tipo" />
        <FieldTextarea<TerminateSchemaInput> name="reason" label="Motivo *" maxLength={500} hint="De 3 a 500 caracteres" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Dar de baja</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Reingreso de un empleado de baja: la baja pasa al historial y la antigüedad cuenta desde la fecha nueva. */
function RehireDialog({ employee, onClose }: { employee: IEmployee; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(rehireSchema, { defaultValues: { hireDate: "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: RehireSchemaType) => {
    const res = await withLoading(rehireEmployee(employee.id, values), "Guardando reingreso...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    toast.success(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={`Reingreso de #${employee.employeeNumber} ${employee.fullName}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<RehireSchemaInput>
          name="hireDate"
          label="Fecha de reingreso *"
          info="La antigüedad (vacaciones) se cuenta desde esta fecha."
        />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Reingresar</button>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Acciones de la ficha: Baja o Reingreso (campo de permisos status) y Restablecer acceso (campo access). Sin
 * permiso de editar, o con el campo restringido, no aparecen; el back también lo valida.
 */
export default function EmployeeActions({
  employee,
  canUpdate,
  fieldAccess,
}: {
  employee: IEmployee;
  canUpdate: boolean;
  fieldAccess: FieldAccess;
}) {
  const [dialog, setDialog] = useState<"terminate" | "rehire" | null>(null);
  const canStatus = canUpdate && !fieldAccess.status;
  const canAccess = canUpdate && !fieldAccess.access;
  const { resetAccess, nipDialog } = useResetAccess(employee);

  if (!canStatus && !canAccess) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {/* Sin NIP el botón va en el aviso de la ficha (Generar NIP) */}
        {canAccess && employee.status === "active" && employee.hasNip !== false && (
          <button type="button" className="btn btn-sm" onClick={resetAccess}>
            <KeyRound className="size-4" />
            Restablecer acceso
          </button>
        )}
        {canStatus &&
          (employee.status === "active" ? (
            <button type="button" className="btn btn-sm btn-outline btn-error" onClick={() => setDialog("terminate")}>
              <UserX className="size-4" />
              Baja
            </button>
          ) : (
            <button type="button" className="btn btn-sm btn-outline btn-success" onClick={() => setDialog("rehire")}>
              <UserCheck className="size-4" />
              Reingreso
            </button>
          ))}
      </div>

      {dialog === "terminate" && <TerminateDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === "rehire" && <RehireDialog employee={employee} onClose={() => setDialog(null)} />}
      {nipDialog}
    </>
  );
}

/**
 * Restablecer acceso: NIP nuevo (llega una sola vez en dataExtra.nip), sin contraseña y sin sesiones. Lo usan el
 * botón de la barra y el aviso "Sin NIP" de la ficha.
 */
function useResetAccess(employee: IEmployee) {
  const router = useRouter();
  const [nip, setNip] = useState<string | null>(null);
  const firstNip = employee.hasNip === false;

  const resetAccess = async () => {
    const ok = await modalConfirm(
      firstNip
        ? "Se genera su NIP para que pueda checar y entrar. ¿Continuar?"
        : "Se genera un NIP nuevo, se borra su contraseña y se cierran sus sesiones. ¿Continuar?",
      { title: firstNip ? "¿Generar el NIP?" : "¿Restablecer el acceso?", confirmText: firstNip ? "Generar NIP" : "Restablecer" },
    );
    if (!ok) return;
    const res = await withLoading(resetEmployeeAccess(employee.id), "Generando NIP...");
    if (!res.success) return modalError(res.message);
    const created = res.dataExtra?.nip;
    if (typeof created === "string") setNip(created);
    else router.refresh();
  };

  const nipDialog = nip ? (
    <NipDialog
      employeeNumber={employee.employeeNumber}
      nip={nip}
      onClose={() => {
        setNip(null);
        router.refresh();
      }}
    />
  ) : null;

  return { resetAccess, nipDialog };
}

/** Aviso de la ficha cuando el empleado no tiene NIP (alta por carga masiva), con el botón para generarlo. */
export function NoNipAlert({
  employee,
  canUpdate,
  fieldAccess,
}: {
  employee: IEmployee;
  canUpdate: boolean;
  fieldAccess: FieldAccess;
}) {
  const { resetAccess, nipDialog } = useResetAccess(employee);
  if (employee.hasNip !== false || employee.status !== "active") return null;
  const canAccess = canUpdate && !fieldAccess.access;

  return (
    <>
      <div role="alert" className="alert alert-warning alert-soft mb-4 flex flex-wrap text-sm">
        <span className="flex-1">Este empleado no tiene NIP: no puede checar ni entrar.</span>
        {canAccess && (
          <button type="button" className="btn btn-sm btn-warning" onClick={resetAccess}>
            <KeyRound className="size-4" />
            Generar NIP
          </button>
        )}
      </div>
      {nipDialog}
    </>
  );
}

/** Baja actual y periodos laborales anteriores (antes de cada reingreso). */
export function EmployeeHistory({ employee }: { employee: IEmployee }) {
  const rows = [
    ...(employee.status === "terminated" && employee.termination
      ? [{ hireDate: employee.hireDate, termination: employee.termination }]
      : []),
    ...[...(employee.history ?? [])].reverse(),
  ];
  if (!rows.length) return null;

  return (
    <section className="mt-8">
      <h2 className="mb-2 text-lg font-semibold">Historial laboral</h2>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Ingreso</th>
              <th>Baja</th>
              <th>Tipo</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.hireDate}-${row.termination.date}-${index}`}>
                <td className="whitespace-nowrap">{formatShortDate(row.hireDate)}</td>
                <td className="whitespace-nowrap">{formatShortDate(row.termination.date)}</td>
                <td>{TERMINATION_TYPE_LABELS[row.termination.type] ?? row.termination.type}</td>
                <td className="min-w-48">{row.termination.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
