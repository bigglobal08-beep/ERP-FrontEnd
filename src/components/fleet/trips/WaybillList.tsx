"use client";

import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import { FileCode2 } from "lucide-react";
import Link from "next/link";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTime, tripHref, WAYBILL_STATUS_BADGE, WAYBILL_STATUS_LABELS, waybillXmlHref, type IWaybill, type WaybillStatus } from "@/lib/fleet/trips";
import type { FilterGroup } from "@/lib/listSearch";

/** Lista de Cartas Porte: folio, viaje, grupo, cargas que ampara, UUID y estado. */
export default function WaybillList({
  waybills,
  total,
  counts,
  page,
  limit,
  branches,
}: {
  waybills: IWaybill[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  branches: { value: string; label: string }[];
}) {
  const filterGroups: FilterGroup[] = [
    { key: "branchId", label: "Sucursal", options: branches },
    {
      key: "status",
      label: "Estado",
      options: (Object.keys(WAYBILL_STATUS_LABELS) as WaybillStatus[]).map((value) => ({ value, label: WAYBILL_STATUS_LABELS[value] })),
    },
  ];
  return (
    <ListLayout>
      <PageTitle title="Cartas Porte" />
      <StageTabs list="fleet-waybills" counts={counts} />
      <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por viaje, envío, traspaso, UUID o grupo..." />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton columns={7} />}>
          {!waybills.length ? (
            <StateMessage message="Sin Cartas Porte. Se timbran desde la ficha de un viaje confirmado." />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <th>Folio</th>
                    <th>Viaje</th>
                    <th>Grupo</th>
                    <th>Ampara</th>
                    <th>UUID</th>
                    <th>Timbrada</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {waybills.map((waybill) => (
                    <tr key={waybill.id} className={`hover:bg-base-200 ${waybill.status === "cancelled" ? "opacity-60" : ""}`}>
                      <td className="font-mono text-sm whitespace-nowrap">{waybill.folio}</td>
                      <td>
                        <Link href={tripHref(waybill.tripId)} className="link link-hover font-mono text-sm">
                          {waybill.tripFolio}
                        </Link>
                      </td>
                      <td className="text-sm">{waybill.groupLabel}</td>
                      <td className="max-w-60 truncate text-xs" title={waybill.cargo.map((item) => item.folio).join(", ")}>
                        {waybill.cargo.map((item) => item.folio).join(", ")}
                      </td>
                      <td className="font-mono text-xs">{waybill.uuid ?? "-"}</td>
                      <td className="text-xs whitespace-nowrap">{formatDateTime(waybill.stampedAt)}</td>
                      <td className="whitespace-nowrap">
                        <span className={`badge badge-soft badge-sm ${WAYBILL_STATUS_BADGE[waybill.status]}`}>{WAYBILL_STATUS_LABELS[waybill.status]}</span>
                        {waybill.provider === "simulated" && <span className="badge badge-warning badge-soft badge-sm ml-1">Simulada</span>}
                      </td>
                      <td>
                        {waybill.uuid && (
                          <a href={waybillXmlHref(waybill.id)} className="btn btn-ghost btn-xs" aria-label={`XML de ${waybill.folio}`}>
                            <FileCode2 className="size-3" aria-hidden="true" /> XML
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
