"use client";

import { Plus } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { addManualCheck } from "@/app/actions/attendance-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import InfoTip from "@/components/ui/form/InfoTip";
import Pagination from "@/components/ui/list/Pagination";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, withLoading } from "@/components/ui/modal/modal";
import { PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ABSENCE_CANCELLED_TOAST,
  checkStatusLabel,
  DAY_COLUMNS,
  formatTimeIn,
  TONE_TEXT,
  todayIn,
  zonedIso,
  type IAttendanceDay,
  type IAttendanceSummary,
} from "@/lib/adminEmployees/attendance";
import { formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { manualCheckSchema, type ManualCheckSchemaInput, type ManualCheckSchemaType } from "@/schemas/attendance.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import CheckDayPanel from "./CheckDayPanel";

type Filters = Pick<IEmployeeFormOptions, "departments" | "branches">;

// Retardo, exceso de comida, salida anticipada y checadas sin clasificar
function SummaryText({ summary }: { summary: IAttendanceSummary }) {
  const items = [
    summary.lateMinutes > 0 && `Retardo ${summary.lateMinutes} min`,
    summary.lunchExcessMinutes > 0 && `Comida +${summary.lunchExcessMinutes} min`,
    summary.earlyExitMinutes > 0 && `Salió ${summary.earlyExitMinutes} min antes`,
    summary.unknownChecks > 0 && `${summary.unknownChecks} sin clasificar`,
  ].filter((item): item is string => !!item);
  if (!items.length) return <span className="text-base-content/40">—</span>;
  return <span className="text-sm">{items.join(" · ")}</span>;
}

// Hora de la primera checada vigente de ese tipo, con el color de su estado
function CheckCell({ day, type, timeZone }: { day: IAttendanceDay; type: string; timeZone: string }) {
  const check = day.checks.find((item) => item.type === type && !item.voided);
  if (!check) return <span className="text-base-content/40">—</span>;
  const status = checkStatusLabel(check);
  return (
    <span className={`font-medium tabular-nums ${status ? TONE_TEXT[status.tone] : ""}`} title={status?.label}>
      {formatTimeIn(check.timestamp, timeZone)}
    </span>
  );
}

/** Empleado, rango de fechas, departamento y sucursal (con el módulo). Cualquier cambio regresa a la página 1. */
function AttendanceFilters({ filters, range, knownEmployees }: { filters: Filters; range: { from: string; to: string }; knownEmployees: Many2oneOption[] }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });

  const update = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      {/* Buscador de empleado: primero, con el alto de los demás filtros (input-sm) y sin el espacio del fieldset */}
      <div className="w-60 [&_.fieldset]:py-0 [&_.input]:h-8 [&_.input]:text-xs">
        <FormProvider {...employeeForm}>
          <FieldMany2one<{ employeeId: string | null }>
            name="employeeId"
            options={knownEmployees}
            loadOptions={searchEmployeeOptions}
            allowClear
            placeholder="Empleado: todos"
            onChange={(value) => update({ employeeId: value ?? "" })}
          />
        </FormProvider>
      </div>
      <label className="flex flex-col gap-1 text-xs">
        Desde
        <input
          type="date"
          className="input input-sm w-40"
          value={range.from}
          max={range.to || undefined}
          onChange={(event) => update({ from: event.target.value, to: range.to })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Hasta
        <input
          type="date"
          className="input input-sm w-40"
          value={range.to}
          min={range.from || undefined}
          onChange={(event) => update({ from: range.from, to: event.target.value })}
        />
      </label>
      {filters.departments.length > 0 && (
        <select
          aria-label="Filtrar por departamento"
          className="select select-sm w-44"
          value={searchParams.get("departmentId") ?? ""}
          onChange={(event) => update({ departmentId: event.target.value })}
        >
          <option value="">Departamento: todos</option>
          {filters.departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      )}
      {filters.branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {filters.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/** Checada manual de RH: la hora se arma con la zona de la empresa. Responde el día ya reclasificado. */
function ManualCheckDialog({ timeZone, onClose, onDone }: { timeZone: string; onClose: () => void; onDone: (day: IAttendanceDay) => void }) {
  const methods = useZodForm(manualCheckSchema, {
    defaultValues: { employeeId: null as unknown as string, date: todayIn(timeZone), time: "", reason: "" },
  });
  // timestamp del back = la hora capturada
  const showError = useActionError(methods.setError, (field) => (field === "timestamp" ? "time" : field));

  const onSubmit = async (values: ManualCheckSchemaType) => {
    const ok = await modalConfirm("¿Seguro que quieres agregar esta checada?");
    if (!ok) return false;
    const res = await withLoading(
      addManualCheck({ employeeId: values.employeeId, timestamp: zonedIso(values.date, values.time, timeZone), reason: values.reason }),
      "Agregando checada...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    toast(ABSENCE_CANCELLED_TOAST);
    onDone(res.data);
  };

  return (
    <FormDialog title="Agregar checada" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="text-base-content/70 mb-2 flex items-start gap-1 text-sm">
          La checada va al día de su turno y el día se vuelve a clasificar.
          <InfoTip text="La checada va al día de su turno y el día se vuelve a clasificar. No se pueden agregar checadas en periodos con la prenómina cerrada." />
        </p>
        <FieldMany2one<ManualCheckSchemaInput>
          name="employeeId"
          label="Empleado *"
          options={[]}
          loadOptions={searchEmployeeOptions}
          placeholder="Buscar por nombre o número"
        />
        <div className="grid gap-x-3 sm:grid-cols-2">
          <FieldDate<ManualCheckSchemaInput> name="date" label="Fecha *" max={todayIn(timeZone)} />
          <FieldText<ManualCheckSchemaInput> name="time" label="Hora *" type="time" />
        </div>
        <FieldTextarea<ManualCheckSchemaInput> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Agregar</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Un renglón por empleado y día laboral. Al abrirlo, el panel con todas sus checadas. */
export default function AttendanceTab({
  days,
  total,
  page,
  limit,
  range,
  error,
  filters,
  timeZone,
  canAdd,
  canVoid,
}: {
  days: IAttendanceDay[];
  total: number;
  page: number;
  limit: number;
  range: { from: string; to: string };
  error: string | null;
  filters: Filters;
  timeZone: string;
  canAdd: boolean;
  canVoid: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<IAttendanceDay | null>(null);
  const [adding, setAdding] = useState(false);
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(days.map((day) => [day.employee.id, toEmployeeOption(day.employee)])).values()];

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AttendanceFilters filters={filters} range={range} knownEmployees={knownEmployees} />
        {canAdd && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            Agregar checada
          </button>
        )}
      </div>

      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !days.length ? (
          <StateMessage message="No hay checadas en estas fechas." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Empleado</th>
                    {DAY_COLUMNS.map((column) => (
                      <th key={column.type}>{column.label}</th>
                    ))}
                    <th>Resumen</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(day)}>
                      <td className="whitespace-nowrap">{formatShortDate(day.date)}</td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => setOpen(day)}>
                          #{day.employee.employeeNumber} {day.employee.name}
                        </button>
                      </td>
                      {DAY_COLUMNS.map((column) => (
                        <td key={column.type}>
                          <CheckCell day={day} type={column.type} timeZone={timeZone} />
                        </td>
                      ))}
                      <td>
                        <SummaryText summary={day.summary} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {open && <CheckDayPanel key={open.id} day={open} timeZone={timeZone} canVoid={canVoid} onClose={() => setOpen(null)} />}
      {adding && (
        <ManualCheckDialog
          timeZone={timeZone}
          onClose={() => setAdding(false)}
          onDone={(day) => {
            setAdding(false);
            // Muestra el día como quedó
            setOpen(day);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
