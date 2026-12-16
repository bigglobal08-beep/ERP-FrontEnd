"use client";

import { Palmtree, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import {
  createVacationAdjustment,
  deleteVacationAdjustment,
  fetchEmployeeVacationBalance,
} from "@/app/actions/vacations-actions";
import { VacationBalanceSummary, VacationBalanceTabs } from "@/components/portal/VacationBalance";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ADJUSTMENT_DAYS_INFO,
  daysText,
  fullDate,
  type IVacationBalance,
  type IVacationMovement,
} from "@/lib/adminEmployees/vacations";
import type { ActionResponse } from "@/lib/definitions";
import {
  vacationAdjustmentSchema,
  type VacationAdjustmentSchemaInput,
  type VacationAdjustmentSchemaType,
} from "@/schemas/vacation.schema";

/** Aniversarios a los que se puede cargar un ajuste: los ya ganados más el siguiente. */
function periodOptions(balance: IVacationBalance) {
  const options = balance.periods
    .filter((period) => period.earned)
    .map((period) => ({ value: period.number, label: `Aniversario ${period.number} · desde ${fullDate(period.earnedOn)}` }));
  if (!options.some((option) => option.value === balance.next.number)) {
    options.push({ value: balance.next.number, label: `Aniversario ${balance.next.number} (siguiente) · desde ${fullDate(balance.next.earnedOn)}` });
  }
  return options;
}

/** Ajustar saldo: para cargar los días que el empleado ya tomó antes de usar el sistema (o regresarle días). */
function AdjustmentDialog({
  employeeId,
  balance,
  onSaved,
  onClose,
}: {
  employeeId: string;
  balance: IVacationBalance;
  onSaved: (message: string) => void;
  onClose: () => void;
}) {
  const options = periodOptions(balance);
  const methods = useZodForm(vacationAdjustmentSchema, {
    defaultValues: { periodNumber: options[0]?.value, days: null as unknown as number, reason: "" },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: VacationAdjustmentSchemaType) => {
    const action = values.days > 0 ? `descontar ${daysText(values.days)}` : `regresar ${daysText(-values.days)}`;
    const ok = await modalConfirm(`Se van a ${action} del aniversario ${values.periodNumber} de ${balance.employee.name}.`, {
      title: "¿Guardar el ajuste?",
      confirmText: "Guardar",
    });
    if (!ok) return false;
    const res = await withLoading(createVacationAdjustment({ employeeId, ...values }), "Guardando ajuste...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.message);
  };

  return (
    <FormDialog title="Ajustar saldo" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldSelect<VacationAdjustmentSchemaInput> name="periodNumber" label="Aniversario *" options={options} placeholder="Elige el aniversario" />
        <FieldNumber<VacationAdjustmentSchemaInput> name="days" label="Días *" decimals={0} info={ADJUSTMENT_DAYS_INFO} hint="De -60 a 60, distinto de 0" />
        <FieldTextarea<VacationAdjustmentSchemaInput> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Saldo de vacaciones de un empleado (vista de RH y ficha del empleado): resumen, periodos y movimientos. Con create
 * se pueden cargar ajustes; con delete, eliminar los ajustes. El back también lo valida.
 */
export function EmployeeVacationBalanceDialog({
  employeeId,
  employeeName,
  canCreate,
  canDelete,
  onClose,
}: {
  employeeId: string;
  employeeName: string;
  canCreate: boolean;
  canDelete: boolean;
  onClose: () => void;
}) {
  // Cada ajuste guardado o eliminado sube version y se vuelve a pedir el saldo
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ version: number; response: ActionResponse<IVacationBalance> } | null>(null);
  const [adjusting, setAdjusting] = useState(false);

  useEffect(() => {
    let alive = true;
    void fetchEmployeeVacationBalance(employeeId).then((response) => {
      if (alive) setResult({ version, response });
    });
    return () => {
      alive = false;
    };
  }, [employeeId, version]);

  const response = result?.response ?? null;
  const balance = response?.success ? (response.data ?? null) : null;
  // Mientras llega el saldo nuevo se sigue viendo el anterior
  const loading = !result || result.version !== version;

  const removeAdjustment = async (movement: IVacationMovement) => {
    const ok = await modalConfirm(`${movement.label} (${daysText(movement.days)}). Los días vuelven al saldo como estaban.`, {
      title: "¿Eliminar el ajuste?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(deleteVacationAdjustment(movement.refId), "Eliminando ajuste...");
    if (!res.success) return modalError(res.message);
    setVersion((value) => value + 1);
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title={`Saldo de vacaciones · ${employeeName}`} onClose={onClose} wide>
      {!result ? (
        <div className="flex justify-center py-8">
          <span className="loading loading-spinner" aria-label="Cargando saldo" />
        </div>
      ) : !balance ? (
        <p className="text-error text-sm">{response?.message ?? "No se pudo obtener el saldo."}</p>
      ) : (
        <div className={`flex flex-col gap-4 ${loading ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <VacationBalanceSummary balance={balance} own={false} />
            {canCreate && (
              <button type="button" className="btn btn-sm" onClick={() => setAdjusting(true)}>
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                Ajustar saldo
              </button>
            )}
          </div>
          <p className="text-base-content/60 text-xs">
            Antigüedad desde el {fullDate(balance.seniorityFrom)} · {balance.yearsOfService}{" "}
            {balance.yearsOfService === 1 ? "año cumplido" : "años cumplidos"}
          </p>
          <VacationBalanceTabs balance={balance} onDeleteAdjustment={canDelete ? removeAdjustment : undefined} />
        </div>
      )}
      {adjusting && balance && (
        <AdjustmentDialog
          employeeId={employeeId}
          balance={balance}
          onClose={() => setAdjusting(false)}
          onSaved={(message) => {
            setVersion((value) => value + 1);
            void modalSuccess(message);
          }}
        />
      )}
    </FormDialog>
  );
}

/** Botón "Saldo" que abre el saldo del empleado. */
export default function VacationBalanceButton({
  employeeId,
  employeeName,
  canCreate,
  canDelete,
  size = "btn-xs",
  label = "Saldo",
}: {
  employeeId: string;
  employeeName: string;
  canCreate: boolean;
  canDelete: boolean;
  size?: "btn-xs" | "btn-sm";
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`btn ${size === "btn-xs" ? "btn-ghost" : ""} ${size}`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <Palmtree className={size === "btn-xs" ? "size-3.5" : "size-4"} aria-hidden="true" />
        {label}
      </button>
      {open && (
        <EmployeeVacationBalanceDialog
          employeeId={employeeId}
          employeeName={employeeName}
          canCreate={canCreate}
          canDelete={canDelete}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
