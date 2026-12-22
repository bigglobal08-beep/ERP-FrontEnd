"use client";

import { ArrowLeft, Eye, TriangleAlert, UserMinus } from "lucide-react";
import { useState } from "react";
import { useController, useWatch } from "react-hook-form";
import { applyWages, previewWages } from "@/app/actions/wages-actions";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import {
  formatWage,
  formatWageDifference,
  isBlockedStatus,
  PAY_PERIOD_DAYS,
  WAGE_BLOCKED_LABELS,
  WAGE_MODE_OPTIONS,
  WAGE_REASON_MAX,
  type IWageFilter,
  type IWagePreview,
  type WageChangeInput,
  type WageMode,
} from "@/lib/adminEmployees/wages";
import {
  defaultWageChange,
  wageChangeSchema,
  type WageChangeSchemaInput,
  type WageChangeSchemaType,
} from "@/schemas/wage.schema";
import { WageDifference } from "./WageHistoryPanel";

/** A quién se le cambia: los marcados (employeeIds) o todos los del filtro actual. */
export type WageTarget = { kind: "ids"; ids: string[] } | { kind: "filter"; filter: IWageFilter; count: number };

// Campos del formulario que el back puede marcar en un 400; los demás (employeeIds, filter) van arriba
const FORM_FIELDS = ["mode", "value", "reason"] as const;
type FormField = (typeof FORM_FIELDS)[number];
const isFormField = (field: string): field is FormField => (FORM_FIELDS as readonly string[]).includes(field);

const pluralEmployees = (count: number) => (count === 1 ? "1 empleado" : `${count} empleados`);

/** Botones segmentados de "Cómo cambia". Al cambiar de modo se limpia el valor: un % no sirve como salario. */
function ModeField({ onModeChange }: { onModeChange: () => void }) {
  const {
    field: { value, onChange },
    fieldState: { error },
  } = useController<WageChangeSchemaInput, "mode">({ name: "mode" });
  return (
    <FieldWrapper name="mode" label="Cómo cambia *" error={error?.message}>
      <div role="radiogroup" aria-label="Cómo cambia" className="join join-vertical sm:join-horizontal">
        {WAGE_MODE_OPTIONS.map((option) => (
          <input
            key={option.value}
            type="radio"
            name="wage-mode"
            aria-label={option.label}
            className="join-item btn btn-sm"
            checked={value === option.value}
            onChange={() => {
              onChange(option.value);
              onModeChange();
            }}
          />
        ))}
      </div>
    </FieldWrapper>
  );
}

function ValueField({ mode }: { mode: WageMode }) {
  // key: el campo se vuelve a montar con su propio formato al cambiar de modo
  if (mode === "percent") {
    return (
      <FieldNumber<WageChangeSchemaInput>
        key={mode}
        name="value"
        label="Porcentaje (%) *"
        decimals={2}
        info="Se redondea a centavos."
        placeholder="Ej. 5"
      />
    );
  }
  return (
    <FieldNumber<WageChangeSchemaInput>
      key={mode}
      name="value"
      label={mode === "set" ? "Salario diario nuevo *" : "Pesos por día *"}
      widget="monetary"
      info={mode === "set" ? "A todos los seleccionados. Nunca baja un salario." : "Se suma al salario diario de cada uno."}
    />
  );
}

function PreviewSummary({ preview }: { preview: IWagePreview }) {
  const { summary } = preview;
  return (
    <div className="bg-base-200 rounded-box mb-3 flex flex-col gap-1 p-3 text-sm">
      <p>
        Cambian <strong className="tabular-nums">{summary.changes}</strong> · Quedan igual{" "}
        <strong className="tabular-nums">{summary.same}</strong>
      </p>
      {summary.changes > 0 && (
        <>
          <p className="tabular-nums">
            Suma diaria:{" "}
            <strong>
              {formatWage(summary.totalBefore)} → {formatWage(summary.totalAfter)}
            </strong>{" "}
            <span className="text-success">({formatWageDifference(summary.totalDifference)})</span>
          </p>
          <p className="text-base-content/70 tabular-nums">
            Por catorcena (estimado): {formatWageDifference(summary.totalDifference * PAY_PERIOD_DAYS)}
          </p>
        </>
      )}
    </div>
  );
}

function PreviewStatus({ status }: { status: IWagePreview["rows"][number]["status"] }) {
  if (status === "change") return null;
  if (status === "same") return <span className="text-base-content/60 text-xs">Queda igual (se omite)</span>;
  return <span className="text-error text-xs font-medium">{WAGE_BLOCKED_LABELS[status]}</span>;
}

function PreviewTable({ preview, onlyBlocked }: { preview: IWagePreview; onlyBlocked: boolean }) {
  const rows = onlyBlocked ? preview.rows.filter((row) => isBlockedStatus(row.status)) : preview.rows;
  return (
    <div className="max-h-[50vh] overflow-auto">
      <table className="table table-sm table-pin-rows">
        <thead>
          <tr>
            <th className="text-right">No.</th>
            <th>Nombre</th>
            <th className="text-right">Antes</th>
            <th className="text-right">Después</th>
            <th className="text-right">Diferencia</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const blocked = isBlockedStatus(row.status);
            const muted = row.status === "same";
            return (
              <tr key={row.employee.id} className={blocked ? "bg-error/10" : muted ? "text-base-content/60" : ""}>
                <td className="text-right tabular-nums">{row.employee.employeeNumber}</td>
                <td className="min-w-40">
                  <span className="font-medium">{row.employee.name}</span>
                  {(row.employee.department || row.employee.position) && (
                    <span className="text-base-content/60 block text-xs">
                      {[row.employee.department, row.employee.position].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums whitespace-nowrap">
                  {row.before == null ? <span className="text-base-content/60">Sin capturar</span> : formatWage(row.before)}
                </td>
                <td className="text-right tabular-nums whitespace-nowrap">{row.after == null ? "—" : formatWage(row.after)}</td>
                <td className="text-right">{row.status === "change" ? <WageDifference value={row.difference} /> : "—"}</td>
                <td className="min-w-36">
                  <PreviewStatus status={row.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Cambiar salario en dos pasos: datos (cómo cambia, valor y motivo) y vista previa. Aplicar manda el mismo cuerpo
 * que la vista previa; el back es todo o nada y nunca baja un salario.
 */
export default function WageChangeDialog({
  target: initialTarget,
  onClose,
  onApplied,
  onDeselect,
}: {
  target: WageTarget;
  onClose: () => void;
  // Ya se aplicó: refrescar la lista y limpiar la selección
  onApplied: () => void;
  // "Quitar a los bloqueados": sacarlos también de la selección de la lista
  onDeselect: (ids: string[]) => void;
}) {
  const methods = useZodForm(wageChangeSchema, { defaultValues: defaultWageChange });
  const [target, setTarget] = useState(initialTarget);
  const [preview, setPreview] = useState<IWagePreview | null>(null);
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  // Error que no es de un campo del formulario (ej. más de 1000 empleados en el filtro)
  const [topError, setTopError] = useState<string | null>(null);
  const mode = useWatch({ control: methods.control, name: "mode" });
  const count = target.kind === "ids" ? target.ids.length : target.count;

  const body = (values: WageChangeSchemaType, to: WageTarget = target): WageChangeInput => ({
    ...(to.kind === "ids" ? { employeeIds: to.ids } : { filter: to.filter }),
    mode: values.mode,
    value: values.value ?? 0,
    reason: values.reason,
  });

  // 400 con campos: valor y motivo en su campo (regresa al paso 1); empleados o filtro arriba. Lo demás, en un modal
  const handleError = async (res: ActionResponse<unknown>) => {
    if (res.status === 400 && res.fieldErrors?.length) {
      const own = res.fieldErrors.filter((error) => isFormField(error.field));
      const others = res.fieldErrors.filter((error) => !isFormField(error.field));
      if (own.length) {
        setPreview(null);
        for (const error of own) methods.setError(error.field as FormField, { type: "server", message: error.message });
      }
      setTopError(others.length ? others.map((error) => error.message).join(" ") : null);
      return;
    }
    await modalError(res.message);
  };

  const requestPreview = async (values: WageChangeSchemaType, to: WageTarget = target) => {
    setTopError(null);
    const res = await withLoading(previewWages(body(values, to)), "Calculando vista previa...");
    if (!res.success || !res.data) {
      await handleError(res);
      return false;
    }
    setPreview(res.data);
    setOnlyBlocked(false);
    return true;
  };

  const values = () => wageChangeSchema.parse(methods.getValues());

  const removeBlocked = async () => {
    if (!preview || target.kind !== "ids") return;
    const blocked = preview.rows.filter((row) => isBlockedStatus(row.status)).map((row) => row.employee.id);
    const ids = target.ids.filter((id) => !blocked.includes(id));
    onDeselect(blocked);
    if (!ids.length) {
      onClose();
      await modalError("Todos los seleccionados bloqueaban el cambio. No quedó nadie a quien aplicarlo.");
      return;
    }
    const next: WageTarget = { kind: "ids", ids };
    setTarget(next);
    await requestPreview(values(), next);
  };

  const apply = async () => {
    if (!preview) return;
    const changes = preview.summary.changes;
    if (!(await modalConfirm(`Se cambiará el salario diario de ${pluralEmployees(changes)}. ¿Continuar?`))) return;
    const current = values();
    const res = await withLoading(applyWages(body(current)), "Cambiando salarios...");
    if (res.success) {
      onClose();
      onApplied();
      await modalSuccess(res.message);
      return;
    }
    // Alguien cambió un salario mientras se revisaba: se avisa y se recalcula
    if (res.status === 409) {
      await modalError(res.message);
      await requestPreview(current);
      return;
    }
    await handleError(res);
  };

  const blocked = preview?.summary.blocked ?? 0;

  return (
    <FormDialog title={`Cambiar salario · ${pluralEmployees(count)}`} onClose={onClose} wide={preview ? "xl" : true}>
      {topError && (
        <div role="alert" className="alert alert-error alert-soft mb-3 text-sm">
          <TriangleAlert className="size-4" aria-hidden="true" />
          <span>{topError}</span>
        </div>
      )}

      {!preview ? (
        <FormLayout methods={methods} onSubmit={(data) => requestPreview(data)} errorMode="inline" guardUnsaved={false}>
          <ModeField onModeChange={() => methods.resetField("value", { defaultValue: null })} />
          <ValueField mode={mode} />
          <FieldTextarea<WageChangeSchemaInput>
            name="reason"
            label="Motivo *"
            rows={2}
            maxLength={WAGE_REASON_MAX}
            placeholder="Aumento anual 2027"
            info="Queda en el historial de cada empleado."
          />
          <div className="mt-2 flex justify-end">
            <button type="submit" className="btn btn-neutral btn-sm">
              <Eye className="size-4" aria-hidden="true" />
              Ver vista previa
            </button>
          </div>
        </FormLayout>
      ) : (
        <>
          <PreviewSummary preview={preview} />
          {blocked > 0 && (
            <div role="alert" className="alert alert-error alert-soft mb-3 flex flex-wrap text-sm">
              <TriangleAlert className="size-4" aria-hidden="true" />
              <span className="flex-1">
                No se puede aplicar: {pluralEmployees(blocked)} {blocked === 1 ? "bloquea" : "bloquean"} el cambio.
              </span>
              <label className="label cursor-pointer gap-2 text-sm">
                <input
                  type="checkbox"
                  className="toggle toggle-sm"
                  checked={onlyBlocked}
                  onChange={(event) => setOnlyBlocked(event.target.checked)}
                />
                Ver solo los bloqueados
              </label>
            </div>
          )}
          {blocked === 0 && preview.summary.changes === 0 && (
            <div role="status" className="alert alert-info alert-soft mb-3 text-sm">
              <span>Nadie cambia: todos quedan igual. Regresa y elige otro valor.</span>
            </div>
          )}
          <PreviewTable preview={preview} onlyBlocked={onlyBlocked} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Regresar
            </button>
            {blocked > 0 && target.kind === "ids" && (
              <button type="button" className="btn btn-outline btn-sm" onClick={removeBlocked}>
                <UserMinus className="size-4" aria-hidden="true" />
                Quitar a los bloqueados
              </button>
            )}
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              disabled={blocked > 0 || preview.summary.changes === 0}
              onClick={apply}
            >
              Aplicar
            </button>
          </div>
        </>
      )}
    </FormDialog>
  );
}
