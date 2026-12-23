"use client";

import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import Chart, { type ChartCategory } from "@/components/ui/charts/Chart";
import InfoTip from "@/components/ui/form/InfoTip";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  formatMinutes,
  formatNumber,
  formatPercent,
  INCIDENCE_KEYS,
  INCIDENCE_LABELS,
  MONTHS_LONG,
  MONTHS_SHORT,
  QUARTER_LABELS,
  quarterOfPeriod,
  TERMINATION_KEYS,
  TERMINATION_LABELS,
  type ILunchExcessPeriod,
  type IStatistics,
  type IStatisticsMonth,
} from "@/lib/adminEmployees/statistics";
import { useUpdateParams } from "../employeeSelection";
import DepartmentsTable from "./DepartmentsTable";
import StatisticsSkeleton, { TILES_GRID } from "./StatisticsSkeleton";
import StatTile from "./StatTile";

type Option = { id: string; name: string };

const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7].map((slot) => `var(--chart-${slot})`);

/** Año, departamento y sucursal, guardados en la URL. */
function Filters({ year, years, departments, branches }: { year: number; years: number[]; departments: Option[]; branches: Option[] }) {
  const update = useUpdateParams();
  const searchParams = useSearchParams();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <select
        aria-label="Año"
        className="select select-sm w-28"
        value={year}
        onChange={(event) => update({ year: event.target.value })}
      >
        {years.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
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
      {branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function Card({ title, info, actions, children }: { title: string; info?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-base-300 bg-base-100 rounded-box min-w-0 border p-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 font-semibold">
          {title}
          {info && <InfoTip text={info} />}
        </h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="join" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={`join-item btn btn-xs ${option.value === value ? "btn-neutral" : ""}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const monthCategories = (months: IStatisticsMonth[]): ChartCategory[] =>
  months.map(({ month }) => ({ key: String(month), label: MONTHS_SHORT[month - 1], title: MONTHS_LONG[month - 1] }));

/** Incidencias por tipo, por trimestre (suma tres meses) o por mes, en número de incidencias o en días. */
function IncidencesCard({ months }: { months: IStatisticsMonth[] }) {
  const [by, setBy] = useState<"quarter" | "month">("quarter");
  const [measure, setMeasure] = useState<"count" | "days">("count");

  // months ya viene sin los meses futuros: un trimestre que no ha empezado no sale
  const groups =
    by === "month"
      ? months.map((month) => [month])
      : [0, 1, 2, 3].map((quarter) => months.filter(({ month }) => Math.floor((month - 1) / 3) === quarter)).filter((group) => group.length);
  const categories =
    by === "month"
      ? monthCategories(months)
      : groups.map(([first]) => {
          const quarter = Math.floor((first.month - 1) / 3);
          return { key: `q${quarter}`, label: QUARTER_LABELS[quarter] };
        });

  return (
    <Card
      title="Incidencias del año"
      info="Una incidencia de varios días cuenta una vez, en el mes de su primer día. En Días se cuentan los días que abarcan."
      actions={
        <>
          <Toggle
            label="Agrupar"
            value={by}
            onChange={setBy}
            options={[
              { value: "quarter", label: "Trimestre" },
              { value: "month", label: "Mes" },
            ]}
          />
          <Toggle
            label="Medida"
            value={measure}
            onChange={setMeasure}
            options={[
              { value: "count", label: "Incidencias" },
              { value: "days", label: "Días" },
            ]}
          />
        </>
      }
    >
      <Chart
        type="bar"
        title={`Incidencias por ${by === "month" ? "mes" : "trimestre"}, en ${measure === "days" ? "días" : "número de incidencias"}`}
        categoryLabel={by === "month" ? "Mes" : "Trimestre"}
        categories={categories}
        series={INCIDENCE_KEYS.map((key, index) => ({
          key,
          label: INCIDENCE_LABELS[key],
          color: CHART_COLORS[index],
          values: groups.map((group) => group.reduce((total, month) => total + month.incidences[key][measure], 0)),
        }))}
        height={240}
        emptyMessage="Sin incidencias en estas fechas."
      />
    </Card>
  );
}

/** Minutos de más en la comida por periodo de nómina, un trimestre a la vez (de inicio, el último con periodos). */
function LunchExcessCard({ periods, year }: { periods: ILunchExcessPeriod[]; year: number }) {
  const quarters = [...new Set(periods.map((period) => quarterOfPeriod(period.startDate, year)))].sort();
  const [quarter, setQuarter] = useState(quarters.at(-1) ?? 0);
  const rows = periods.filter((period) => quarterOfPeriod(period.startDate, year) === quarter);
  return (
    <Card
      title="Exceso de comida por periodo de nómina"
      actions={
        quarters.length > 0 && (
          <select
            aria-label="Trimestre"
            className="select select-xs w-28"
            value={quarter}
            onChange={(event) => setQuarter(Number(event.target.value))}
          >
            {quarters.map((value) => (
              <option key={value} value={value}>
                {QUARTER_LABELS[value]}
              </option>
            ))}
          </select>
        )
      }
    >
      <Chart
        type="bar"
        title="Minutos de exceso de comida por periodo de nómina"
        categoryLabel="Periodo"
        categories={rows.map((period) => ({
          key: period.id,
          label: `P${period.number}`,
          title: `Periodo ${period.number}`,
          details: [
            { label: "Del", value: formatShortDate(period.startDate) },
            { label: "Al", value: formatShortDate(period.endDate) },
            { label: "Veces", value: formatNumber(period.times) },
            { label: "Empleados", value: formatNumber(period.employees) },
          ],
        }))}
        series={[{ key: "minutes", label: "Exceso", color: CHART_COLORS[0], values: rows.map((period) => period.minutes) }]}
        format={formatMinutes}
        emptyMessage={periods.length ? "Sin exceso de comida en este trimestre." : "No hay periodos de nómina que hayan empezado en este año."}
      />
    </Card>
  );
}

/** Bajas por tipo: una barra por tipo con su número. */
function TerminationTypes({ totals }: { totals: IStatistics["summary"]["terminationsByType"] }) {
  const highest = Math.max(...TERMINATION_KEYS.map((key) => totals[key]));
  if (!highest) return <p className="text-base-content/70 py-10 text-center text-sm">Sin bajas en el año.</p>;
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {TERMINATION_KEYS.map((key) => (
        <li key={key}>
          <span className="flex justify-between gap-2">
            <span>{TERMINATION_LABELS[key]}</span>
            <span className="font-semibold tabular-nums">{formatNumber(totals[key])}</span>
          </span>
          <span className="mt-1 block h-2">
            {totals[key] > 0 && (
              <span
                className="block h-full rounded-r-sm"
                style={{ width: `${(totals[key] / highest) * 100}%`, backgroundColor: CHART_COLORS[0] }}
              />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Panel({ data, range }: { data: IStatistics; range: { from: string; to: string } }) {
  const { summary } = data;
  const months = data.months.filter((month) => !month.future);
  const categories = monthCategories(months);
  return (
    <div className="flex flex-col gap-4">
      <div className="text-base-content/70 text-sm">
        <p>
          Datos del {formatShortDate(range.from)} al {formatShortDate(range.to)}
        </p>
        <p className="mt-1 text-xs">
          La asistencia y las incidencias cuentan solo a los empleados que participan en reportes. Las altas, bajas y la plantilla
          cuentan a todos. Las incidencias pendientes de autorizar no se cuentan.
        </p>
      </div>

      <dl className={TILES_GRID}>
        <StatTile label="Empleados" value={formatNumber(summary.headcount)} />
        <StatTile label="Asistencia" value={formatPercent(summary.attendance.attendanceRate)} />
        <StatTile
          label="Retardos"
          value={formatNumber(summary.attendance.lates)}
          detail={formatMinutes(summary.attendance.lateMinutes)}
        />
        <StatTile label="Exceso de comida" value={formatMinutes(summary.attendance.lunchExcessMinutes)} />
        <StatTile label="Altas" value={formatNumber(summary.hires)} />
        <StatTile label="Bajas" value={formatNumber(summary.terminations)} />
        <StatTile label="Rotación" value={formatPercent(summary.turnoverRate)} />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Asistencia por mes">
          <Chart
            type="line"
            title="Porcentaje de asistencia por mes"
            categoryLabel="Mes"
            categories={categories}
            series={[
              {
                key: "attendanceRate",
                label: "Asistencia",
                color: CHART_COLORS[0],
                values: months.map((month) => month.attendance.attendanceRate),
              },
            ]}
            format={formatPercent}
            minSpan={10}
            max={100}
            integers={false}
            emptyMessage="Todavía no hay días que contar."
          />
        </Card>
        <Card title="Retardos por mes">
          <Chart
            type="bar"
            title="Retardos por mes"
            categoryLabel="Mes"
            categories={categories}
            series={[{ key: "lates", label: "Retardos", color: CHART_COLORS[0], values: months.map((month) => month.attendance.lates) }]}
            emptyMessage="Sin retardos en estas fechas."
          />
        </Card>
      </div>

      <IncidencesCard months={months} />
      <LunchExcessCard periods={data.lunchExcessByPeriod} year={data.year} />

      <h2 className="mt-2 text-lg font-semibold">Personal</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Altas y bajas por mes">
          <Chart
            type="bar"
            title="Altas y bajas por mes"
            categoryLabel="Mes"
            categories={categories}
            series={[
              { key: "hires", label: "Altas", color: CHART_COLORS[0], values: months.map((month) => month.hires) },
              { key: "terminations", label: "Bajas", color: CHART_COLORS[1], values: months.map((month) => month.terminations) },
            ]}
            emptyMessage="Sin altas ni bajas en estas fechas."
          />
        </Card>
        <Card title="Plantilla por mes" info="Empleados al terminar cada mes (en el mes en curso, hoy).">
          <Chart
            type="line"
            title="Plantilla por mes"
            categoryLabel="Mes"
            categories={categories}
            series={[{ key: "headcount", label: "Empleados", color: CHART_COLORS[0], values: months.map((month) => month.headcount) }]}
            emptyMessage="Sin datos de plantilla."
          />
        </Card>
        <Card title="Bajas por tipo">
          <TerminationTypes totals={summary.terminationsByType} />
        </Card>
      </div>

      <Card title="Por departamento">
        <DepartmentsTable departments={data.byDepartment} />
      </Card>
    </div>
  );
}

/** Estadísticas de la empresa: solo totales por mes, periodo y departamento. Los filtros viven en la URL. */
export default function StatisticsScreen({
  data,
  error,
  year,
  years,
  departments,
  branches,
}: {
  data: IStatistics | null;
  error: string | null;
  year: number;
  years: number[];
  departments: Option[];
  branches: Option[];
}) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Estadísticas" />
      <Filters year={year} years={years} departments={departments} branches={branches} />
      <PendingSwap skeleton={<StatisticsSkeleton />}>
        {error || !data ? (
          <StateMessage variant="error" message={error ?? "No se pudieron obtener las estadísticas."} />
        ) : !data.range ? (
          <StateMessage message={`El año ${data.year} todavía no empieza`} />
        ) : (
          // Al cambiar de año el trimestre elegido vuelve a empezar
          <Panel key={data.year} data={data} range={data.range} />
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
