"use client";

import { Check, Copy, Eye, Fingerprint, KeyRound, Pencil, Trash2, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  rehireEmployee,
  resetEmployeeAccess,
  revealCheckerPassword,
  terminateEmployee,
  updateEmployee,
} from "@/app/actions/employees-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate, TERMINATION_TYPE_LABELS, type IEmployee, type TerminationType } from "@/lib/adminEmployees/interface";
import {
  checkerPasswordSchema,
  rehireSchema,
  terminateSchema,
  type CheckerPasswordSchemaType,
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

/** Captura de la contraseña de checador: la primera o una nueva (que también quita el bloqueo del checador). */
function CheckerPasswordForm({ employee, onSaved, onCancel }: { employee: IEmployee; onSaved: (message: string) => void; onCancel?: () => void }) {
  const methods = useZodForm(checkerPasswordSchema, { defaultValues: { checkerPassword: "" } });
  const showError = useActionError(methods.setError);
  const changing = employee.hasCheckerPassword === true;

  const onSubmit = async ({ checkerPassword }: CheckerPasswordSchemaType) => {
    const ok = await modalConfirm(`${employee.fullName} checará solo con esta contraseña.`, {
      title: changing ? "¿Cambiar la contraseña de checador?" : "¿Guardar la contraseña de checador?",
      confirmText: changing ? "Cambiar" : "Guardar",
    });
    if (!ok) return false;
    const res = await withLoading(updateEmployee(employee.id, { checkerPassword }), "Guardando contraseña...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onSaved(res.message);
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
      <FieldText<CheckerPasswordSchemaType>
        name="checkerPassword"
        label={changing ? "Contraseña nueva *" : "Contraseña de checador *"}
        inputMode="numeric"
        maxLength={8}
        hint={`De 4 a 8 dígitos, para checar en la tablet.${changing ? " Al cambiarla también se quita el bloqueo del checador." : ""}`}
      />
      <div className="mt-2 flex justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn btn-sm" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className="btn btn-neutral btn-sm">Guardar</button>
      </div>
    </FormLayout>
  );
}

/**
 * Contraseña de checador: solo sirve para checar en la tablet. Sin ella se captura; con ella se consulta (el valor se
 * pide hasta el clic y se borra al cerrar), se cambia o se quita.
 */
function CheckerPasswordDialog({ employee, onClose }: { employee: IEmployee; onClose: () => void }) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Next oculta las páginas visitadas sin desmontarlas: al salir de la ficha el valor tampoco se queda en memoria
  useEffect(() => () => setSecret(null), []);

  const finish = async (message: string) => {
    onClose();
    router.refresh();
    await modalSuccess(message);
  };

  const reveal = async () => {
    const res = await withLoading(revealCheckerPassword(employee.id), "Consultando contraseña...");
    const value = res.data?.checkerPassword;
    if (!res.success) return modalError(res.message);
    if (!value) {
      // Alguien la quitó mientras la ficha estaba abierta
      onClose();
      router.refresh();
      return modalError(res.message);
    }
    setCopied(false);
    setSecret(value);
  };

  const copy = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const remove = async () => {
    const ok = await modalConfirm("Volverá a checar con su NIP.", { title: "¿Quitar la contraseña de checador?", confirmText: "Quitar" });
    if (!ok) return;
    const res = await withLoading(updateEmployee(employee.id, { checkerPassword: null }), "Quitando contraseña...");
    if (!res.success) return modalError(res.message);
    await finish(res.message);
  };

  return (
    <FormDialog title={`Contraseña de checador de #${employee.employeeNumber} ${employee.fullName}`} onClose={onClose}>
      {!employee.hasCheckerPassword ? (
        <>
          <p className="mb-3 text-sm">Este empleado checa con su NIP.</p>
          <CheckerPasswordForm employee={employee} onSaved={finish} />
        </>
      ) : changing ? (
        <CheckerPasswordForm employee={employee} onSaved={finish} onCancel={() => setChanging(false)} />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm">Este empleado checa solo con su contraseña de checador.</p>
          {secret && (
            <div className="bg-base-200 rounded-box flex items-center justify-between gap-2 p-3">
              <code className="flex-1 text-center text-3xl font-semibold tracking-[0.2em] select-all">{secret}</code>
              <button type="button" className="btn btn-sm" onClick={copy}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Copiada" : "Copiar"}
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!secret && (
              <button type="button" className="btn btn-sm" onClick={reveal}>
                <Eye className="size-4" />
                Ver
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSecret(null);
                setChanging(true);
              }}
            >
              <Pencil className="size-4" />
              Cambiar
            </button>
            <button type="button" className="btn btn-sm btn-outline btn-error" onClick={remove}>
              <Trash2 className="size-4" />
              Quitar
            </button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}

/**
 * Acciones de la ficha: Baja o Reingreso (campo de permisos status), Restablecer acceso (campo access) y Contraseña
 * de checador (campo checkerPassword). Sin permiso de editar, o con el campo restringido, no aparecen; el back también lo valida.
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
  const [dialog, setDialog] = useState<"terminate" | "rehire" | "checkerPassword" | null>(null);
  const canStatus = canUpdate && !fieldAccess.status;
  const canAccess = canUpdate && !fieldAccess.access;
  const canCheckerPassword = canUpdate && !fieldAccess.checkerPassword && employee.status === "active";
  const { resetAccess, nipDialog } = useResetAccess(employee);

  if (!canStatus && !canAccess && !canCheckerPassword) return null;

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
        {canCheckerPassword && (
          <button type="button" className="btn btn-sm" onClick={() => setDialog("checkerPassword")}>
            <Fingerprint className="size-4" />
            Contraseña de checador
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
      {dialog === "checkerPassword" && <CheckerPasswordDialog employee={employee} onClose={() => setDialog(null)} />}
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
        ? "Se genera su NIP para que pueda entrar al sistema. ¿Continuar?"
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

/** Sin NIP no entra al sistema; que pueda checar depende de su contraseña de checador (no viene si está oculta). */
const noNipMessage = ({ hasCheckerPassword }: IEmployee) =>
  hasCheckerPassword === undefined
    ? "Este empleado no tiene NIP: no puede entrar al sistema."
    : hasCheckerPassword
      ? "Este empleado no tiene NIP: puede checar, pero no entrar al sistema."
      : "Este empleado no tiene NIP ni contraseña de checador: no puede checar ni entrar.";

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
        <span className="flex-1">{noNipMessage(employee)}</span>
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
