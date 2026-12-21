"use client";

import { Undo2 } from "lucide-react";
import { z } from "zod";
import FieldDate from "@/components/ui/form/FieldDate";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  PAYROLL_DATE_INFO,
  PREPAYROLL_SOURCE_LABELS,
  TRANSFER_DATE_INFO,
  type IPrepayroll,
  type IPrepayrollRow,
} from "@/lib/adminEmployees/prepayroll";

const MISSING = "Elige la fecha de nómina";
const schema = z.object({
  payrollDate: z.string({ error: MISSING }).regex(/^\d{4}-\d{2}-\d{2}$/, MISSING),
});
type PayrollDateForm = z.infer<typeof schema>;

/**
 * Fecha de nómina de un renglón. mode "change": prenómina abierta (PATCH; con "Regresar a la fecha de la incidencia"
 * si RH ya la cambió). mode "transfer": prenómina cerrada, pasa el renglón a una abierta. Un 400 se marca en el campo;
 * un 409 (fecha repetida) deja el diálogo abierto para elegir otro día; lo demás cierra y se pasa a onFailure.
 */
export default function PayrollDateDialog({
  row,
  mode,
  onSave,
  onSuccess,
  onFailure,
  onClose,
}: {
  row: IPrepayrollRow;
  mode: "change" | "transfer";
  onSave: (payrollDate: string | null) => Promise<ActionResponse<IPrepayroll>>;
  onSuccess: (payrollDate: string | null, response: ActionResponse<IPrepayroll>) => void;
  onFailure: (response: ActionResponse<IPrepayroll>) => void | Promise<void>;
  onClose: () => void;
}) {
  const transfer = mode === "transfer";
  const methods = useZodForm(schema, {
    defaultValues: { payrollDate: transfer ? "" : (row.payrollDate ?? "") },
  });

  const save = async (payrollDate: string | null) => {
    const res = await withLoading(onSave(payrollDate), transfer ? "Pasando la incidencia..." : "Guardando fecha de nómina...");
    if (res.success) {
      onClose();
      onSuccess(payrollDate, res);
      return true;
    }
    const fieldError = res.status === 400 ? res.fieldErrors?.find((error) => error.field === "payrollDate") : undefined;
    if (fieldError) {
      methods.setError("payrollDate", {
        type: "server",
        message: fieldError.message,
      });
      return false;
    }
    if (res.status === 409 && !transfer) {
      // Fecha repetida: se queda abierto para elegir otro día
      await modalError(res.message);
      return false;
    }
    onClose();
    await onFailure(res);
    return false;
  };

  const onSubmit = async ({ payrollDate }: PayrollDateForm) => {
    if (transfer) {
      const ok = await modalConfirm(
        `La incidencia sale de esta prenómina cerrada y entra a la prenómina abierta con fecha de nómina ${formatShortDate(payrollDate)}.`,
        { title: "Pasar a otra prenómina", confirmText: "Pasar" },
      );
      if (!ok) return false;
    }
    if (!(await save(payrollDate))) return false;
  };

  const restore = async () => {
    if (!(await modalConfirm(`La fecha de nómina regresa a la fecha de la incidencia (${formatShortDate(row.incidenceDate)}).`)))
      return;
    await save(null);
  };

  return (
    <FormDialog title={transfer ? "Pasar a otra prenómina" : "Cambiar fecha de nómina"} onClose={onClose}>
      <p className="mb-2 text-sm">
        #{row.employee.employeeNumber} {row.employee.name} · {PREPAYROLL_SOURCE_LABELS[row.source]} ({row.code}) del{" "}
        {formatShortDate(row.incidenceDate)}
      </p>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<PayrollDateForm>
          name="payrollDate"
          label="Fecha de nómina *"
          info={transfer ? TRANSFER_DATE_INFO : PAYROLL_DATE_INFO}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary btn-sm">
            {transfer ? "Pasar" : "Guardar"}
          </button>
          {!transfer && row.dateChanged && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void restore()}>
              <Undo2 className="size-4" aria-hidden="true" />
              Regresar a la fecha de la incidencia
            </button>
          )}
        </div>
      </FormLayout>
    </FormDialog>
  );
}
