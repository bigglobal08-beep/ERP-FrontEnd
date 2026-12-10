"use client";

import { Play, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { runAbsenceDay } from "@/app/actions/absences-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, withLoading } from "@/components/ui/modal/modal";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ABSENCE_MAX_DAYS,
  addBusinessDays,
  RUN_DAY_TEXT,
  RUN_STATUS,
  runResultText,
  type IAbsenceRun,
} from "@/lib/adminEmployees/absences";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { businessWeekday, formatShortDate } from "@/lib/adminEmployees/interface";
import { runDaySchema, type RunDaySchemaInput, type RunDaySchemaType } from "@/schemas/absence.schema";

/** Botón de emergencia: procesa otra vez un día (de ayer a hace 62 días). Responde la bitácora de ese día. */
function RunDayDialog({ yesterday, onClose }: { yesterday: string; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(runDaySchema, { defaultValues: { date: yesterday } });
  const showError = useActionError(methods.setError);

  const onSubmit = async ({ date }: RunDaySchemaType) => {
    const res = await withLoading(runAbsenceDay(date), "Procesando el día...");
    if (!res.success || !res.data) {
      // 409: prenómina cerrada o ese día ya se está procesando
      if (res.status === 409) {
        onClose();
        await modalError(res.message);
        router.refresh();
        return;
      }
      await showError(res);
      return false;
    }
    const run = res.data;
    if (run.status === "failed") toast.error(`${formatShortDate(run.date)}: ${run.error ?? "el proceso falló"}`);
    else toast.success(`${formatShortDate(run.date)}: ${runResultText(run)}`, { duration: 6000 });
    onClose();
    router.refresh();
  };

  return (
    <FormDialog title="Procesar un día" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="mb-2 text-sm">{RUN_DAY_TEXT}</p>
        <FieldDate<RunDaySchemaInput> name="date" label="Día *" min={addBusinessDays(yesterday, 1 - ABSENCE_MAX_DAYS)} max={yesterday} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">
          Procesar
        </button>
      </FormLayout>
    </FormDialog>
  );
}

function RunStatusBadge({ run }: { run: IAbsenceRun }) {
  const status = RUN_STATUS[run.status];
  const badge = <span className={`badge badge-soft badge-sm whitespace-nowrap ${status.badge}`}>{status.label}</span>;
  if (run.status !== "failed" || !run.error) return badge;
  return (
    <span className="tooltip tooltip-right" data-tip={run.error}>
      {badge}
    </span>
  );
}

/** Bitácora del proceso diario de faltas: un renglón por día procesado, el más reciente primero. */
export default function AbsenceRunsTab({
  runs,
  error,
  timeZone,
  yesterday,
  missedYesterday,
  canRun,
}: {
  runs: IAbsenceRun[];
  error: string | null;
  timeZone: string;
  // Ayer en la zona de la empresa (máximo del selector)
  yesterday: string;
  // Ya pasó la hora del proceso y ayer no está "Listo"
  missedYesterday: boolean;
  canRun: boolean;
}) {
  const [running, setRunning] = useState(false);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base-content/70 text-sm">Días que revisó el proceso de faltas.</p>
        <ConditionalRender cond={canRun}>
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setRunning(true)}>
            <Play className="size-4" aria-hidden="true" />
            Procesar un día
          </button>
        </ConditionalRender>
      </div>

      <ConditionalRender cond={missedYesterday}>
        <div role="alert" className="alert alert-warning alert-soft py-2 text-sm">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>El proceso de ayer no ha corrido.{canRun ? " Puedes procesarlo con el botón." : ""}</span>
        </div>
      </ConditionalRender>

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !runs.length ? (
          <StateMessage message="Todavía no se ha procesado ningún día." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Día</th>
                  <th>Estado</th>
                  <th>Cómo</th>
                  <th>Resultado</th>
                  <th className="text-right">Veces</th>
                  <th>Terminó</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-base-200">
                    <td className="whitespace-nowrap">
                      {formatShortDate(run.date)}
                      <span className="text-base-content/60 block text-xs capitalize">{businessWeekday(run.date)}</span>
                    </td>
                    <td>
                      <RunStatusBadge run={run} />
                    </td>
                    <td className="text-sm">{run.trigger === "cron" ? "Automático" : `Manual: ${run.by.name}`}</td>
                    <td className="text-sm">{run.status === "running" ? "—" : runResultText(run)}</td>
                    <td className="text-right tabular-nums">{run.runs}</td>
                    <td className="whitespace-nowrap text-sm">{run.finishedAt ? formatDateTimeIn(run.finishedAt, timeZone) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PendingSwap>

      {running && <RunDayDialog yesterday={yesterday} onClose={() => setRunning(false)} />}
    </section>
  );
}
