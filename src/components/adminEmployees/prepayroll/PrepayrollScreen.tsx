"use client";

import { ArrowRightLeft, CalendarDays, Download, FileSpreadsheet, Lock } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { closePrepayroll, setPrepayrollDate, transferPrepayrollRow } from "@/app/actions/prepayroll-actions";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import ListSearch from "@/components/ui/list/ListSearch";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  CANT_CLOSE_TEXT,
  PENDING_DATE_TEXT,
  PENDING_SIGN_TEXT,
  PREPAYROLL_SOURCE_LABELS,
  PREPAYROLL_SOURCES,
  prepayrollHours,
  type IPrepayroll,
  type IPrepayrollPeriod,
  type IPrepayrollRow,
} from "@/lib/adminEmployees/prepayroll";
import { prepayrollExcelHref, prepayrollNomipaqHref } from "@/lib/adminEmployees/routes";
import { downloadXlsx } from "@/components/ui/downloadXlsx";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import PayrollDateDialog from "./PayrollDateDialog";
import PeriodPicker from "./PeriodPicker";

// ---- Resumen ----

function SummaryCards({ prepayroll }: { prepayroll: IPrepayroll }) {
  const update = usePermitFilterUpdate();
  const { summary } = prepayroll;
  const card = (label: string, value: number, issue = false) => {
    const alert = issue && value > 0;
    const content = (
      <>
        <div className="stat-title text-xs">{label}</div>
        <div className={`stat-value text-lg tabular-nums ${alert ? "text-error" : ""}`}>{value}</div>
      </>
    );
    // Sin fecha y Choques: al hacer clic filtran lo que hay que resolver
    return alert ? (
      <button
        key={label}
        type="button"
        className="stat hover:bg-error/5 cursor-pointer px-4 py-2 text-left"
        onClick={() => update({ onlyIssues: "true" })}
        title="Ver solo lo que hay que resolver"
      >
        {content}
      </button>
    ) : (
      <div key={label} className="stat px-4 py-2">
        {content}
      </div>
    );
  };
  return (
    <div className="stats stats-horizontal border-base-300 w-full overflow-x-auto border lg:w-auto">
      {card("Renglones", summary.rows)}
      {card("Empleados", summary.employees)}
      {card("Pendientes", summary.pending)}
      {card("Extemporáneas", summary.extemporaneous)}
      {card("Sin fecha", summary.missingDate, true)}
      {card("Choques", summary.conflicts, true)}
    </div>
  );
}

/** Botones del encabezado. Mientras carga otro periodo se deshabilitan: todavía apuntan al anterior. */
function HeaderActions({
  prepayroll,
  canClose,
  onClose,
}: {
  prepayroll: IPrepayroll;
  canClose: boolean;
  onClose: () => void;
}) {
  const { pending } = usePendingNavigation();
  return (
    <>
      <button
        type="button"
        className="btn btn-sm"
        disabled={pending}
        onClick={() => void downloadXlsx(prepayrollExcelHref(prepayroll.period.id), "prenomina.xlsx")}
      >
        <Download className="size-4" aria-hidden="true" />
        Descargar Excel
      </button>
      <button
        type="button"
        className="btn btn-sm"
        disabled={pending}
        onClick={() => void downloadXlsx(prepayrollNomipaqHref(prepayroll.period.id), "nomipaq.xlsx")}
      >
        <FileSpreadsheet className="size-4" aria-hidden="true" />
        Plantilla NOMIPAQ
      </button>
      {prepayroll.period.status === "open" && canClose && (
        <span
          className={prepayroll.canClose ? "" : "tooltip tooltip-left"}
          data-tip={prepayroll.canClose ? undefined : CANT_CLOSE_TEXT}
        >
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={pending || !prepayroll.canClose}
            onClick={() => onClose()}
          >
            <Lock className="size-4" aria-hidden="true" />
            Cerrar prenómina
          </button>
        </span>
      )}
    </>
  );
}

// ---- Filtros ----

/** Buscador de empleado (con el alto de los demás filtros). */
function EmployeeFilter({ knownEmployees }: { knownEmployees: Many2oneOption[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const employeeForm = useForm<{ employeeId: string | null }>({
    defaultValues: { employeeId: searchParams.get("employeeId") },
  });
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

/** Búsqueda por nombre o número primero; luego empleado, departamento, tipo y "Solo por resolver". Todo lo filtra el back. */
function Filters({
  departments,
  knownEmployees,
}: {
  departments: { id: string; name: string }[];
  knownEmployees: Many2oneOption[];
}) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListSearch placeholder="Buscar por nombre o número" />
      <EmployeeFilter knownEmployees={knownEmployees} />
      {departments.length > 0 && (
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
      )}
      <select
        aria-label="Filtrar por tipo de incidencia"
        className="select select-sm w-52"
        value={searchParams.get("source") ?? ""}
        onChange={(event) => update({ source: event.target.value })}
      >
        <option value="">Incidencia: todas</option>
        {PREPAYROLL_SOURCES.map((source) => (
          <option key={source} value={source}>
            {PREPAYROLL_SOURCE_LABELS[source]}
          </option>
        ))}
      </select>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="toggle toggle-sm"
          checked={searchParams.get("onlyIssues") === "true"}
          onChange={(event) => update({ onlyIssues: event.target.checked ? "true" : "" })}
        />
        Solo por resolver
      </label>
    </div>
  );
}

// ---- Tabla ----

const Tip = ({ text, children }: { text: string; children: ReactNode }) => (
  <span className="tooltip tooltip-left" data-tip={text}>
    {children}
  </span>
);

/** Chips de estado; en las abiertas, también lo que hay que resolver. */
function RowStatus({ row }: { row: IPrepayrollRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {row.issues.includes("conflict") && <span className="badge badge-sm badge-error whitespace-nowrap">Fecha repetida</span>}
      {row.issues.includes("missingDate") && (
        <span className="badge badge-sm badge-warning whitespace-nowrap">Sin fecha de nómina</span>
      )}
      {row.pending && (
        <Tip text={PENDING_SIGN_TEXT}>
          <span className="badge badge-sm badge-warning badge-outline whitespace-nowrap">Pendiente de firma</span>
        </Tip>
      )}
      {row.extemporaneous && (
        <span className="badge badge-sm badge-secondary whitespace-nowrap">
          Extemporánea
          {row.originPeriod ? ` · periodo ${row.originPeriod.number}` : ""}
        </span>
      )}
      {row.dateChanged && <span className="badge badge-sm badge-info whitespace-nowrap">Fecha cambiada</span>}
      {row.originPeriod && !row.extemporaneous && (
        <span className="badge badge-sm badge-ghost whitespace-nowrap">De periodo {row.originPeriod.number}</span>
      )}
    </div>
  );
}

const rowTone = (row: IPrepayrollRow) =>
  row.issues.includes("conflict") ? "bg-error/10" : row.issues.includes("missingDate") ? "bg-warning/15" : "";

function PrepayrollTable({
  rows,
  open,
  canUpdate,
  onChangeDate,
  onTransfer,
}: {
  rows: IPrepayrollRow[];
  open: boolean;
  canUpdate: boolean;
  onChangeDate: (row: IPrepayrollRow) => void;
  onTransfer: (row: IPrepayrollRow) => void;
}) {
  // Abierta: se cambia la fecha de lo que no está pendiente. Cerrada: se pasa a otra prenómina
  const showActions = canUpdate && (open ? rows.some((row) => !row.pending) : rows.length > 0);

  const payrollDateCell = (row: IPrepayrollRow) => {
    if (row.pending) {
      return (
        <Tip text={PENDING_DATE_TEXT}>
          <span className="text-base-content/50">—</span>
        </Tip>
      );
    }
    if (!row.payrollDate) return <span className="text-warning font-medium">Sin fecha</span>;
    return formatShortDate(row.payrollDate);
  };

  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>No.</th>
            <th>Empleado</th>
            <th>Departamento</th>
            <th>Incidencia</th>
            <th>Clave</th>
            <th className="text-right">Horas</th>
            <th>Fecha de la incidencia</th>
            <th>Fecha de nómina</th>
            <th>Estado</th>
            {showActions && <th className="text-right">Acciones</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            // Agrupa por empleado (ya vienen ordenados): sus datos solo en el primer renglón del grupo
            const firstOfGroup = index === 0 || rows[index - 1].employeeId !== row.employeeId;
            return (
              <tr key={row.key} className={`${rowTone(row)} ${firstOfGroup && index > 0 ? "border-base-300 border-t-2" : ""}`}>
                <td className="tabular-nums">{firstOfGroup ? row.employee.employeeNumber : ""}</td>
                <td className="font-medium">{firstOfGroup ? row.employee.name : ""}</td>
                <td>{firstOfGroup ? (row.department?.name ?? "—") : ""}</td>
                <td>
                  <div>{PREPAYROLL_SOURCE_LABELS[row.source]}</div>
                  <div className="text-base-content/60 text-xs">{row.detail}</div>
                </td>
                <td className="font-mono text-xs whitespace-nowrap">{row.code}</td>
                <td className="text-right tabular-nums">{prepayrollHours(row.hours)}</td>
                <td className="whitespace-nowrap">{formatShortDate(row.incidenceDate)}</td>
                <td className="whitespace-nowrap">{payrollDateCell(row)}</td>
                <td>
                  <RowStatus row={row} />
                </td>
                {showActions && (
                  <td>
                    <div className="flex justify-end">
                      {open && !row.pending && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => onChangeDate(row)}>
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          Cambiar fecha
                        </button>
                      )}
                      {!open && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => onTransfer(row)}>
                          <ArrowRightLeft className="size-3.5" aria-hidden="true" />
                          Pasar a otra prenómina
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Renglones que se sacaron de la cerrada y se mandaron a una abierta. */
function TransferredSection({ prepayroll, timeZone }: { prepayroll: IPrepayroll; timeZone: string }) {
  if (!prepayroll.transferred.length) return null;
  // El nombre se toma de los renglones que quedan; si la persona ya no tiene otro, se muestra solo la clave
  const names = new Map(prepayroll.rows.map((row) => [row.employeeId, `#${row.employee.employeeNumber} ${row.employee.name}`]));
  return (
    <details className="collapse-arrow border-base-300 collapse mt-4 border">
      <summary className="collapse-title text-sm font-semibold">
        Pasadas a otra prenómina ({prepayroll.transferred.length})
      </summary>
      <div className="collapse-content overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Empleado</th>
              <th>Clave</th>
              <th>Fecha de la incidencia</th>
              <th>Pasó a</th>
              <th>Quién y cuándo</th>
            </tr>
          </thead>
          <tbody>
            {prepayroll.transferred.map((item) => (
              <tr key={`${item.key}-${item.at}`}>
                <td>{names.get(item.employeeId) ?? "—"}</td>
                <td className="font-mono text-xs">{item.code}</td>
                <td className="whitespace-nowrap">{formatShortDate(item.incidenceDate)}</td>
                <td className="whitespace-nowrap">
                  Periodo {item.toPeriod.number} ({item.toPeriod.year}) · {formatShortDate(item.payrollDate)}
                </td>
                <td>
                  {item.by.name} · {formatDateTimeIn(item.at, timeZone)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ---- Pantalla ----

/**
 * Prenómina de RH: periodo, resumen, descargas, cierre, filtros y tabla. Abierta: se cambia la fecha de nómina
 * (update). Cerrada: solo lectura, y con update se pasa un renglón a una prenómina abierta. Las mutaciones revalidan
 * la página, así la tabla regresa con los mismos filtros.
 */
export default function PrepayrollScreen({
  periods,
  year,
  period,
  prepayroll,
  error,
  departments,
  timeZone,
  canUpdate,
  canClose,
}: {
  periods: IPrepayrollPeriod[];
  year: number;
  period: IPrepayrollPeriod | null;
  prepayroll: IPrepayroll | null;
  error: string | null;
  departments: { id: string; name: string }[];
  timeZone: string;
  canUpdate: boolean;
  canClose: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<{
    row: IPrepayrollRow;
    mode: "change" | "transfer";
  } | null>(null);
  const isOpen = prepayroll?.period.status === "open";
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [
    ...new Map((prepayroll?.rows ?? []).map((row) => [row.employee.id, toEmployeeOption(row.employee)])).values(),
  ];

  /** Periodo del año mostrado que contiene la fecha (para avisar a qué periodo se fue el renglón). */
  const periodOf = (date: string) => periods.find((item) => item.startDate <= date && date <= item.endDate);

  const close = async () => {
    if (!prepayroll) return;
    const { pending } = prepayroll.summary;
    const message =
      `La prenómina del periodo ${prepayroll.period.number} se congela y ya no se puede reabrir. ` +
      "Lo que se capture después con fecha de este periodo entrará como extemporáneo en la siguiente." +
      (pending
        ? ` Hay ${pending} pendiente${pending === 1 ? "" : "s"} de firma que quedará${pending === 1 ? "" : "n"} fuera.`
        : "");
    if (
      !(await modalConfirm(message, {
        title: "Cerrar prenómina",
        confirmText: "Cerrar",
        danger: true,
      }))
    )
      return;
    const res = await withLoading(closePrepayroll(prepayroll.period.id), "Cerrando prenómina...");
    if (res.success) {
      await modalSuccess(res.message);
      return;
    }
    await modalError(res.message);
    router.refresh();
  };

  const onFailure = async (res: { status: number; message: string }) => {
    await modalError(res.message);
    if (res.status === 403 || res.status === 404 || res.status === 409) router.refresh();
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Prenómina">
        {prepayroll && !error && <HeaderActions prepayroll={prepayroll} canClose={canClose} onClose={() => void close()} />}
      </PageTitle>
      <PeriodPicker periods={periods} year={year} period={period}>
        {period && (
          <>
            <span className={`badge badge-sm ${period.status === "closed" ? "badge-ghost" : "badge-success"}`}>
              {period.status === "closed" ? "Cerrada" : "Abierta"}
            </span>
            {period.isCurrent && <span className="badge badge-sm badge-outline">Actual</span>}
          </>
        )}
      </PeriodPicker>

      {!periods.length ? (
        <StateMessage message={`No hay periodos de nómina en ${year}. Genéralos en Configuración → Periodos.`} />
      ) : (
        <PendingSwap skeleton={<TableSkeleton columns={9} rows={8} />}>
          {error || !prepayroll ? (
            <StateMessage variant="error" message={error ?? "No se pudo cargar la prenómina."} />
          ) : (
            <>
              {!isOpen && (
                <div className="text-base-content/60 mb-3 space-y-1 text-sm">
                  {prepayroll.closedAt && (
                    <p>
                      Cerrada el {formatDateTimeIn(prepayroll.closedAt, timeZone)}
                      {prepayroll.closedBy ? ` por ${prepayroll.closedBy.name}` : ""}.
                    </p>
                  )}
                  {!!period?.pendingLeft && (
                    <p>
                      {period.pendingLeft} pendiente
                      {period.pendingLeft === 1 ? "" : "s"} de firma quedaron fuera; si se autorizan entran como extemporáneas en
                      la siguiente.
                    </p>
                  )}
                </div>
              )}

              <div className="mb-3">
                <SummaryCards prepayroll={prepayroll} />
              </div>

              <Filters departments={departments} knownEmployees={knownEmployees} />

              {!prepayroll.rows.length ? (
                <StateMessage message="No hay incidencias con estos filtros." />
              ) : (
                <PrepayrollTable
                  rows={prepayroll.rows}
                  open={isOpen}
                  canUpdate={canUpdate}
                  onChangeDate={(row) => setEditing({ row, mode: "change" })}
                  onTransfer={(row) => setEditing({ row, mode: "transfer" })}
                />
              )}

              <TransferredSection prepayroll={prepayroll} timeZone={timeZone} />
            </>
          )}
        </PendingSwap>
      )}

      {editing && prepayroll && (
        <PayrollDateDialog
          key={editing.row.key}
          row={editing.row}
          mode={editing.mode}
          onSave={(payrollDate) =>
            editing.mode === "transfer"
              ? transferPrepayrollRow(prepayroll.period.id, editing.row.key, payrollDate ?? "")
              : setPrepayrollDate(prepayroll.period.id, editing.row.key, payrollDate)
          }
          onSuccess={(payrollDate, res) => {
            const { startDate, endDate } = prepayroll.period;
            // Si la nueva fecha es de otro periodo, el renglón ya no está en esta prenómina
            if (editing.mode === "change" && payrollDate && (payrollDate < startDate || payrollDate > endDate)) {
              const target = periodOf(payrollDate);
              void modalSuccess(
                target ? `La incidencia pasó al periodo ${target.number}` : "La incidencia pasó a otra prenómina",
              );
            } else void modalSuccess(res.message);
          }}
          onFailure={onFailure}
          onClose={() => setEditing(null)}
        />
      )}
    </PendingNavigationRoot>
  );
}
