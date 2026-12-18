"use client";

import { Gavel } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FormTabs from "@/components/ui/form/FormTabs";
import Pagination from "@/components/ui/list/Pagination";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { signaturesText } from "@/lib/adminEmployees/absenceActs";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  datesText,
  latesText,
  PENALTY_STATUS,
  PENALTY_TYPE_LABELS,
  penaltyDatesText,
  periodText,
  type IAbsenceCandidate,
  type ILateCandidate,
  type IPenalty,
  type IPenaltyCandidates,
  type PenaltyType,
} from "@/lib/adminEmployees/penalties";
import { penaltyHref } from "@/lib/adminEmployees/routes";
import type { ActionResponse } from "@/lib/definitions";
import { AbsenceActChip } from "../absenceActs/AbsenceActChip";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import CreatePenaltyDialog from "./CreatePenaltyDialog";
import { PenaltyStatusBadge } from "./PenaltyParts";

export type PenaltiesTabId = "candidates" | "penalties";

function Tabs({ tab }: { tab: PenaltiesTabId }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  return (
    <FormTabs
      tabs={[
        { id: "candidates", label: "Pendientes de penalizar" },
        { id: "penalties", label: "Penalizaciones" },
      ]}
      value={tab}
      // Cada pestaña pide sus datos y tiene sus filtros: se navega sin los de la otra
      onChange={(id) => navigate(id === "penalties" ? `${pathname}?tab=penalties` : pathname)}
    />
  );
}

/** Empleado (primero), rango de fechas y departamento; en Penalizaciones además tipo y estado. */
function Filters({
  knownEmployees,
  departments,
  range,
  dateLabel,
  withTypeAndStatus,
}: {
  knownEmployees: Many2oneOption[];
  departments: { id: string; name: string }[];
  range: { from: string; to: string };
  dateLabel: string;
  withTypeAndStatus: boolean;
}) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });
  const select = (key: string, label: string, options: { value: string; label: string }[], width: string) => (
    <select
      aria-label={`Filtrar por ${label.toLowerCase()}`}
      className={`select select-sm ${width}`}
      value={searchParams.get(key) ?? ""}
      onChange={(event) => update({ [key]: event.target.value })}
    >
      <option value="">{label}: todos</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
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
        {dateLabel}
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
      {departments.length > 0 &&
        select(
          "departmentId",
          "Departamento",
          departments.map((department) => ({ value: department.id, label: department.name })),
          "w-44",
        )}
      {withTypeAndStatus && (
        <>
          {select(
            "type",
            "Tipo",
            Object.entries(PENALTY_TYPE_LABELS).map(([value, label]) => ({ value, label })),
            "w-40",
          )}
          {select(
            "status",
            "Estado",
            Object.entries(PENALTY_STATUS).map(([value, { label }]) => ({ value, label })),
            "w-48",
          )}
        </>
      )}
    </div>
  );
}

/** Una tarjeta por empleado con sus faltas injustificadas sin penalizar: se marcan y "Penalizar". */
function AbsenceCard({
  group,
  canCreate,
  canOpenActs,
  onPenalize,
}: {
  group: IAbsenceCandidate;
  canCreate: boolean;
  canOpenActs: boolean;
  onPenalize: (ids: string[]) => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const toggle = (id: string) => setChecked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  return (
    <li className="card card-border bg-base-100">
      <div className="card-body gap-2 p-4">
        <p className="font-semibold">
          #{group.employee.employeeNumber} {group.employee.name}
        </p>
        <ul className="flex flex-col gap-1">
          {group.absences.map((absence) => (
            <li key={absence.id} className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                {canCreate && (
                  <input type="checkbox" className="checkbox checkbox-sm" checked={checked.includes(absence.id)} onChange={() => toggle(absence.id)} />
                )}
                {formatShortDate(absence.date)}
              </label>
              {absence.act && <AbsenceActChip act={absence.act} canOpen={canOpenActs} />}
            </li>
          ))}
        </ul>
        {canCreate && (
          <div className="card-actions justify-end">
            <button type="button" className="btn btn-neutral btn-xs" disabled={!checked.length} onClick={() => onPenalize(checked)}>
              <Gavel className="size-3.5" aria-hidden="true" />
              Penalizar
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

type Creating = { type: PenaltyType; absences: IAbsenceCandidate | null; lates: ILateCandidate | null; selected: string[] };

/** Pestaña "Pendientes de penalizar": faltas por empleado y retardos por empleado y periodo. */
function CandidatesTab({
  candidates,
  error,
  canCreate,
  canOpenActs,
  days,
  today,
}: {
  candidates: IPenaltyCandidates | null;
  error: string | null;
  canCreate: boolean;
  canOpenActs: boolean;
  days: number | null;
  today: string;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState<Creating | null>(null);
  const absences = candidates?.absences ?? [];
  const lates = candidates?.lates ?? [];
  // Al penalizar por retardos se ofrecen también sus faltas (y al revés) por si RH cambia el tipo
  const absencesOf = (employeeId: string) => absences.find((group) => group.employee.id === employeeId) ?? null;
  const readyLatesOf = (employeeId: string) => lates.find((row) => row.employee.id === employeeId && row.ready) ?? null;

  const onConflict = async (res: ActionResponse<unknown>) => {
    await modalError(res.message);
    router.refresh();
  };

  if (error) return <StateMessage variant="error" message={error} />;

  return (
    <PendingSwap skeleton={<TableSkeleton columns={4} rows={6} />}>
      <div className="flex flex-col gap-6">
        <section>
          <h2 className="mb-2 font-semibold">Faltas injustificadas</h2>
          {!absences.length ? (
            <StateMessage message="No hay faltas injustificadas pendientes de penalizar en estas fechas." />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {absences.map((group) => (
                <AbsenceCard
                  key={group.employee.id}
                  group={group}
                  canCreate={canCreate}
                  canOpenActs={canOpenActs}
                  onPenalize={(ids) =>
                    setCreating({ type: "absences", absences: group, lates: readyLatesOf(group.employee.id), selected: ids })
                  }
                />
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-2 font-semibold">Retardos</h2>
          {!lates.length ? (
            <StateMessage message="No hay retardos pendientes de penalizar en estas fechas." />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Periodo</th>
                    <th>Retardos sin penalizar</th>
                    <th>Penalizaciones</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {lates.map((row) => (
                    <tr key={`${row.employee.id}-${row.period.start}`}>
                      <td>
                        #{row.employee.employeeNumber} {row.employee.name}
                      </td>
                      <td className="whitespace-nowrap">{periodText(row.period)}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {row.dates.map((date) => (
                            <span key={date} className="badge badge-ghost badge-sm">
                              {formatShortDate(date)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-sm">
                        Lleva {row.penalties} {row.penalties === 1 ? "penalización" : "penalizaciones"} en el periodo
                        <span className="text-base-content/60 block text-xs">La siguiente es con {latesText(row.required)}</span>
                      </td>
                      <td className="text-right">
                        {row.ready ? (
                          canCreate && (
                            <button
                              type="button"
                              className="btn btn-neutral btn-xs"
                              onClick={() => setCreating({ type: "lates", absences: absencesOf(row.employee.id), lates: row, selected: [] })}
                            >
                              <Gavel className="size-3.5" aria-hidden="true" />
                              Penalizar
                            </button>
                          )
                        ) : (
                          <span className="text-base-content/50 text-xs whitespace-nowrap">
                            Le faltan {latesText(Math.max(0, row.required - row.dates.length))}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {creating && (
        <CreatePenaltyDialog
          type={creating.type}
          absences={creating.absences}
          lates={creating.lates}
          selectedAbsenceIds={creating.selected}
          days={days}
          today={today}
          onClose={() => setCreating(null)}
          onCreated={async (penalty) => {
            await modalSuccess("Penalización creada");
            router.push(penaltyHref(penalty.id));
          }}
          onConflict={onConflict}
        />
      )}
    </PendingSwap>
  );
}

/** Pestaña "Penalizaciones": la lista con sus filtros. */
function PenaltiesTab({
  penalties,
  total,
  page,
  limit,
  error,
  timeZone,
}: {
  penalties: IPenalty[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  timeZone: string;
}) {
  const router = useRouter();
  const open = (id: string) => router.push(penaltyHref(id));

  return (
    <PendingSwap skeleton={<TableSkeleton columns={9} rows={8} />}>
      {error ? (
        <StateMessage variant="error" message={error} />
      ) : !penalties.length ? (
        <StateMessage message="No hay penalizaciones con estos filtros." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Empleado</th>
                  <th>Departamento</th>
                  <th>Tipo</th>
                  <th>Faltas o retardos</th>
                  <th>Días de castigo</th>
                  <th>Firmas</th>
                  <th>Estado</th>
                  <th>Creada</th>
                </tr>
              </thead>
              <tbody>
                {penalties.map((penalty) => (
                  <tr key={penalty.id} className="hover:bg-base-200 cursor-pointer" onClick={() => open(penalty.id)}>
                    <td className="tabular-nums">{penalty.employee.employeeNumber}</td>
                    <td>
                      <button type="button" className="link link-hover text-left font-medium" onClick={() => open(penalty.id)}>
                        {penalty.employeeName}
                      </button>
                    </td>
                    <td>{penalty.department?.name ?? "—"}</td>
                    <td className="whitespace-nowrap">{PENALTY_TYPE_LABELS[penalty.type]}</td>
                    <td className="min-w-32 text-sm">{penaltyDatesText(penalty)}</td>
                    <td className="min-w-28 text-sm">{datesText(penalty.days)}</td>
                    <td className="whitespace-nowrap tabular-nums">{signaturesText(penalty)}</td>
                    <td>
                      <PenaltyStatusBadge status={penalty.status} />
                    </td>
                    <td className="whitespace-nowrap">{formatDateTimeIn(penalty.createdAt, timeZone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} limit={limit} total={total} />
        </>
      )}
    </PendingSwap>
  );
}

/** Penalizaciones de RH: pestañas Pendientes de penalizar y Penalizaciones (misma sección de permisos). */
export default function PenaltiesScreen({
  tab,
  range,
  departments,
  candidates,
  list,
}: {
  tab: PenaltiesTabId;
  range: { from: string; to: string };
  departments: { id: string; name: string }[];
  candidates?: Parameters<typeof CandidatesTab>[0];
  list?: Parameters<typeof PenaltiesTab>[0];
}) {
  // Para mostrar el nombre del empleado filtrado
  const refs =
    tab === "penalties"
      ? (list?.penalties ?? []).map((penalty) => penalty.employee)
      : [...(candidates?.candidates?.absences ?? []), ...(candidates?.candidates?.lates ?? [])].map((item) => item.employee);
  const knownEmployees = [...new Map(refs.map((ref) => [ref.id, toEmployeeOption(ref)])).values()];

  return (
    <PendingNavigationRoot>
      <PageTitle title="Penalizaciones" />
      <Tabs tab={tab} />
      <Filters
        knownEmployees={knownEmployees}
        departments={departments}
        range={range}
        dateLabel={tab === "penalties" ? "Creada desde" : "Desde"}
        withTypeAndStatus={tab === "penalties"}
      />
      {tab === "candidates" && candidates && <CandidatesTab {...candidates} />}
      {tab === "penalties" && list && <PenaltiesTab {...list} />}
    </PendingNavigationRoot>
  );
}
