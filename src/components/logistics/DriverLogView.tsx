"use client";

import { ChevronDown, ChevronRight, FileDown, Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import toast from "react-hot-toast";
import { saveMileage } from "@/app/actions/logistics-actions";
import { downloadXlsx } from "@/components/ui/downloadXlsx";
import StateMessage from "@/components/ui/StateMessage";
import { formatDay } from "@/lib/fleet/trips";
import { VISIT_TYPE_LABELS, type IDriverDay, type IMileage } from "@/lib/logistics/interface";
import { visitHref } from "@/lib/logistics/routes";
import MileageDialog from "./MileageDialog";
import PeriodPicker from "./PeriodPicker";

const time = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(value)) : "-";
const RESULT = { done: "Realizada", not_done: "No realizada", on_route: "En ruta" } as const;
const RESULT_BADGE = { done: "badge-success", not_done: "badge-error", on_route: "badge-warning" } as const;
const keyOf = (row: IDriverDay) => `${row.date}|${row.driver}`;

/** Bitácora: un renglón por chofer y día con sus salidas, horarios y kilómetros; al abrirlo, cada salida. */
export default function DriverLogView({
  rows,
  from,
  to,
  exportHref,
  canEditMileage,
}: {
  rows: IDriverDay[];
  from: string;
  to: string;
  exportHref: string;
  canEditMileage: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ row: IDriverDay; mileage: IMileage } | null>(null);
  const sum = (key: "deliveries" | "pickups" | "errands" | "total" | "done" | "failed") => rows.reduce((total, row) => total + row[key], 0);
  const km = rows.reduce((total, row) => total + (row.km ?? 0), 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <PeriodPicker from={from} to={to} />
        <button type="button" className="btn btn-sm ml-auto" disabled={!rows.length} onClick={() => void downloadXlsx(exportHref, "bitacora-choferes.xlsx")}>
          <FileDown className="size-4" aria-hidden="true" />
          Exportar a Excel
        </button>
      </div>
      {!rows.length ? (
        <StateMessage message="Sin salidas en este periodo." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th className="w-8" />
                <th>Fecha</th>
                <th>Chofer</th>
                <th className="text-right">Envíos</th>
                <th className="text-right">Recolecciones</th>
                <th className="text-right">Mandaditos</th>
                <th className="text-right">Total</th>
                <th className="text-right">Realizadas</th>
                <th>Primera salida</th>
                <th>Última entrega</th>
                <th className="text-right">Kilómetros</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const key = keyOf(row);
                const expanded = open === key;
                return (
                  <Fragment key={key}>
                    <tr className="hover:bg-base-200">
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs btn-square"
                          aria-expanded={expanded}
                          aria-label={`Salidas de ${row.driver}`}
                          onClick={() => setOpen(expanded ? null : key)}
                        >
                          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </td>
                      <td className="whitespace-nowrap">{formatDay(row.date)}</td>
                      <td className="font-medium">{row.driver}</td>
                      <td className="text-right tabular-nums">{row.deliveries || "-"}</td>
                      <td className="text-right tabular-nums">{row.pickups || "-"}</td>
                      <td className="text-right tabular-nums">{row.errands || "-"}</td>
                      <td className="text-right font-medium tabular-nums">{row.total}</td>
                      <td className="text-right tabular-nums">
                        {row.done}
                        {row.failed > 0 && <span className="text-error"> · {row.failed} no</span>}
                      </td>
                      <td className="whitespace-nowrap">{time(row.firstOutAt)}</td>
                      <td className="whitespace-nowrap">{time(row.lastDoneAt)}</td>
                      <td className="text-right whitespace-nowrap tabular-nums">{row.km === null ? <span className="text-base-content/50">Sin capturar</span> : `${row.km.toLocaleString("es-MX")} km`}</td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td />
                        <td colSpan={10}>
                          <ul className="mb-3 flex flex-col gap-1">
                            {row.mileage.map((item) => (
                              <li key={item.vehicle?.label ?? ""} className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{item.vehicle?.label ?? "Sin vehículo"}</span>
                                <span className="text-base-content/70 tabular-nums">
                                  {item.startKm === null
                                    ? "sin odómetro"
                                    : `${item.startKm.toLocaleString("es-MX")} → ${item.endKm === null ? "falta el final" : item.endKm.toLocaleString("es-MX")}`}
                                </span>
                                {canEditMileage && (
                                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditing({ row, mileage: item })}>
                                    <Pencil className="size-3" aria-hidden="true" />
                                    Kilometraje
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                          <table className="table table-xs">
                            <thead>
                              <tr>
                                <th>Salida</th>
                                <th>Cierre</th>
                                <th>Visita</th>
                                <th>Tipo</th>
                                <th>Destino</th>
                                <th>Resultado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {row.outings.map((outing, index) => (
                                <tr key={`${outing.visitId}-${index}`}>
                                  <td className="whitespace-nowrap">{time(outing.outAt)}</td>
                                  <td className="whitespace-nowrap">{time(outing.closedAt)}</td>
                                  <td>
                                    <Link href={visitHref(outing.visitId)} className="link link-hover font-mono">
                                      {outing.folio}
                                    </Link>
                                  </td>
                                  <td>
                                    {VISIT_TYPE_LABELS[outing.type]}
                                    {outing.reference && <span className="text-base-content/60 block font-mono text-xs">{outing.reference}</span>}
                                  </td>
                                  <td>{outing.destination}</td>
                                  <td>
                                    <span className={`badge badge-soft badge-xs ${RESULT_BADGE[outing.result]}`}>{RESULT[outing.result]}</span>
                                    {outing.reason && <span className="text-base-content/60 block text-xs">{outing.reason}</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td />
                <td colSpan={2}>Total del periodo</td>
                <td className="text-right tabular-nums">{sum("deliveries")}</td>
                <td className="text-right tabular-nums">{sum("pickups")}</td>
                <td className="text-right tabular-nums">{sum("errands")}</td>
                <td className="text-right tabular-nums">{sum("total")}</td>
                <td className="text-right tabular-nums">{sum("done")}</td>
                <td colSpan={2} />
                <td className="text-right tabular-nums">{km.toLocaleString("es-MX")} km</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {editing && (
        <MileageDialog
          title={`Kilometraje · ${editing.row.driver} · ${formatDay(editing.row.date)}`}
          mileage={editing.mileage}
          onSave={async (body) => {
            const res = await saveMileage({ ...body, date: editing.row.date, driver: editing.row.driver });
            if (res.success) {
              toast.success(res.message);
              setEditing(null);
              router.refresh();
            }
            return res;
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
