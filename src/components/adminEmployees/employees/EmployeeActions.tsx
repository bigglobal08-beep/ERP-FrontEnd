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
  const router = useRouter();
  const [dialog, setDialog] = useState<"terminate" | "rehire" | null>(null);
  const [nip, setNip] = useState<string | null>(null);
  const canStatus = canUpdate && !fieldAccess.status;
  const canAccess = canUpdate && !fieldAccess.access;

  const resetAccess = async () => {
    const ok = await modalConfirm("Se genera un NIP nuevo, se borra su contraseña y se cierran sus sesiones. ¿Continuar?", {
      title: "¿Restablecer el acceso?",
      confirmText: "Restablecer",
    });
    if (!ok) return;
    const res = await withLoading(resetEmployeeAccess(employee.id), "Generando NIP...");
    if (!res.success) return modalError(res.message);
    const created = res.dataExtra?.nip;
    if (typeof created === "string") setNip(created);
    else router.refresh();
  };

  if (!canStatus && !canAccess) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canAccess && employee.status === "active" && (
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
      {nip && (
        <NipDialog
          employeeNumber={employee.employeeNumber}
          nip={nip}
          onClose={() => {
            setNip(null);
            router.refresh();
          }}
        />
      )}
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
