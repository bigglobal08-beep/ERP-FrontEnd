"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { deleteOvertime } from "@/app/actions/overtime-actions";
import OvertimeDetail, { OvertimePeriod } from "@/components/portal/OvertimeDetail";
import { IncidenceStatusBadge } from "@/components/portal/PermitDetail";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import ReasonDialog from "@/components/portal/ReasonDialog";
import VacationFilters from "@/components/portal/VacationFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate, type IPayPeriod } from "@/lib/adminEmployees/interface";
import { hoursText, moneyText, OVER_DAILY_TEXT, OVER_WEEKLY_TEXT, type IOvertime } from "@/lib/adminEmployees/overtime";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

/** Buscador de empleado: va primero, con el alto de los demás filtros (igual que en Permisos). */
function EmployeeFilter({ knownEmployees }: { knownEmployees: Many2oneOption[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });

  return (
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
  );
}

/** Año y periodo de nómina en que se pagan (sin permiso de ver la configuración no hay catálogo y no se muestra). */
function PeriodFilter({ periods, year, currentYear }: { periods: IPayPeriod[] | null; year: number; currentYear: number }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  if (!periods) return null;
  const years = [currentYear - 1, currentYear, currentYear + 1];
  return (
    <>
      <select
        aria-label="Año del periodo"
        className="select select-sm w-24"
        value={year}
        // Otro año: el periodo elegido ya no aplica
        onChange={(event) => update({ year: event.target.value, payPeriodId: "" })}
      >
        {years.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por periodo de nómina"
        className="select select-sm w-48"
        value={searchParams.get("payPeriodId") ?? ""}
        onChange={(event) => update({ payPeriodId: event.target.value })}
      >
        <option value="">Periodo: todos</option>
        {periods.map((period) => (
          <option key={period.id} value={period.id}>
            #{period.number} · {formatShortDate(period.startDate)} al {formatShortDate(period.endDate)}
          </option>
        ))}
      </select>
    </>
  );
}

/** Departamento (después de las fechas). */
function DepartmentFilter({ departments }: { departments: { id: string; name: string }[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  if (!departments.length) return null;
  return (
    <select
      aria-label="Filtrar por departamento"
      className="select select-sm w-44"
      value={searchParams.get("departmentId") ?? ""}
      onChange={(event) => update({ departmentId: event.target.value })}
    >
      <option value="">Departamento: todos</option>
      {departments.map((department) => (
        <option key={department.id} value={department.id}>
          {department.name}
        </option>
      ))}
    </select>
  );
}

/** Ícono de aviso de la LFT con su explicación. */
function LftWarning({ overtime }: { overtime: IOvertime }) {
  const texts = [overtime.warnings.overDailyLimit && OVER_DAILY_TEXT, overtime.warnings.overWeeklyTimes && OVER_WEEKLY_TEXT].filter(Boolean);
  if (!texts.length) return null;
  const text = texts.join(" · ");
  return (
    <span className="tooltip tooltip-left text-warning inline-flex" data-tip={text}>
      <AlertTriangle className="size-4" aria-label={text} />
    </span>
  );
}

/** Dobles, triples y monto de los renglones validados de la página. */
function Totals({ rows, showMoney }: { rows: IOvertime[]; showMoney: boolean }) {
  const validated = rows.filter((row) => row.validation);
  const sum = (pick: (row: IOvertime) => number) => validated.reduce((total, row) => total + pick(row), 0);
  const items = [
    { label: "Horas dobles", value: hoursText(sum((row) => row.validation?.doubleHours ?? 0)) },
    { label: "Horas triples", value: hoursText(sum((row) => row.validation?.tripleHours ?? 0)) },
    ...(showMoney ? [{ label: "Monto", value: moneyText(sum((row) => row.validation?.amount ?? 0)) }] : []),
  ];
  return (
    <div className="stats stats-horizontal border-base-300 mb-3 w-full overflow-x-auto border sm:w-auto">
      {items.map((item) => (
        <div key={item.label} className="stat px-4 py-2">
          <div className="stat-title text-xs">{item.label}</div>
          <div className="stat-value text-lg tabular-nums">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Vista de RH: lista con filtros, totales de la página, detalle de solo lectura con el desglose del monto (RH valida
 * desde su portal) y eliminar con motivo (delete). El dinero solo sale si el back lo manda (permiso de ver el salario).
 */
export default function OvertimeScreen({
  overtime,
  total,
  page,
  limit,
  error,
  departments,
  periods,
  year,
  currentYear,
  timeZone,
  canDelete,
}: {
  overtime: IOvertime[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: { id: string; name: string }[];
  // null = sin permiso de ver los periodos (no se muestra ese filtro)
  periods: IPayPeriod[] | null;
  year: number;
  currentYear: number;
  timeZone: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState<IOvertime | null>(null);
  const [deleting, setDeleting] = useState<IOvertime | null>(null);
  const rows = overtime.filter((item) => !removed.includes(item.id));
  // Sin permiso de ver el salario el back manda el monto en null en todos: no se muestra la columna
  const showMoney = rows.some((row) => row.validation?.amount != null);
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(overtime.map((item) => [item.employee.id, toEmployeeOption(item.employee)])).values()];

  const amountCell = (item: IOvertime) => {
    if (!item.validation) return "—";
    if (item.validation.dailyWage == null) return <span className="text-warning text-xs whitespace-nowrap">Sin salario capturado</span>;
    return moneyText(item.validation.amount);
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Horas extras" />
      <VacationFilters leading={<EmployeeFilter knownEmployees={knownEmployees} />}>
        <PeriodFilter periods={periods} year={year} currentYear={currentYear} />
        <DepartmentFilter departments={departments} />
      </VacationFilters>

      <PendingSwap skeleton={<TableSkeleton columns={10} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No hay horas extras con estos filtros." />
        ) : (
          <>
            <Totals rows={rows} showMoney={showMoney} />
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Fecha</th>
                    <th className="text-right">Horas</th>
                    <th className="text-right">Dobles</th>
                    <th className="text-right">Triples</th>
                    {showMoney && <th className="text-right">Monto</th>}
                    <th>Periodo</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(item)}>
                      <td className="tabular-nums">{item.employee.employeeNumber}</td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => setOpen(item)}>
                          {item.employee.name}
                        </button>
                      </td>
                      <td>{item.department?.name ?? "—"}</td>
                      <td className="whitespace-nowrap">{formatShortDate(item.date)}</td>
                      <td className="text-right tabular-nums">
                        <span className="inline-flex items-center justify-end gap-1">
                          <LftWarning overtime={item} />
                          {hoursText(item.hours)}
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{item.validation ? hoursText(item.validation.doubleHours) : "—"}</td>
                      <td className="text-right tabular-nums">{item.validation ? hoursText(item.validation.tripleHours) : "—"}</td>
                      {showMoney && <td className="text-right tabular-nums">{amountCell(item)}</td>}
                      <td>
                        <OvertimePeriod overtime={item} />
                      </td>
                      <td>
                        <IncidenceStatusBadge status={item.status} />
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          {canDelete && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleting(item);
                              }}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Eliminar
                            </button>
                          )}
                        </div>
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

      {open && (
        <OvertimeDetail
          key={open.id}
          overtime={open}
          timeZone={timeZone}
          own={false}
          showMoney={showMoney}
          onClose={() => setOpen(null)}
          actions={
            canDelete ? (
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDeleting(open)}>
                <Trash2 className="size-4" aria-hidden="true" />
                Eliminar
              </button>
            ) : undefined
          }
        />
      )}
      {deleting && (
        <ReasonDialog<{ id: string }>
          title={`Eliminar horas extras · #${deleting.employee.employeeNumber} ${deleting.employee.name}`}
          required
          submitLabel="Eliminar"
          loading="Eliminando horas extras..."
          onConfirm={(reason) => deleteOvertime(deleting.id, reason)}
          onSuccess={(res) => {
            setRemoved((list) => [...list, deleting.id]);
            if (open?.id === deleting.id) setOpen(null);
            void modalSuccess(res.message);
          }}
          onFailure={async (res) => {
            await modalError(res.message);
            if (res.status === 403 || res.status === 404 || res.status === 409) router.refresh();
          }}
          onClose={() => setDeleting(null)}
        >
          <p className="mb-2 text-sm">
            {formatShortDate(deleting.date)} · {hoursText(deleting.hours)}.
          </p>
        </ReasonDialog>
      )}
    </PendingNavigationRoot>
  );
}
