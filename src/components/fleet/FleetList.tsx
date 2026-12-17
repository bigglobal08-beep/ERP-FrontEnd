"use client";

import { ArchiveRestore, Ban, Building2, Download, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applyFleetImport, bulkFleet, reviewFleetImport } from "@/app/actions/fleet-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import ListActionsMenu, { type ListAction } from "@/components/ui/list/ListActionsMenu";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SelectionBar from "@/components/ui/list/SelectionBar";
import SortableHeader from "@/components/ui/list/SortableHeader";
import useListSelection, { type ListSelection } from "@/components/ui/list/useListSelection";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalPrompt, withLoading } from "@/components/ui/modal/modal";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  EXPIRY_BADGE,
  EXPIRY_LABELS,
  FLEET_STATUS_BADGE,
  FLEET_STATUS_LABELS,
  type FleetKind,
  type IDriver,
  type IFleetRecord,
  type ITrailer,
  type IVehicle,
} from "@/lib/fleet/interface";
import { FLEET_DOWNLOAD_PATH, FLEET_EXPORT_FILTERS, FLEET_PATHS, fleetTemplateHref, FLEET_TEXTS, newFleetHref } from "@/lib/fleet/routes";
import { listHref } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";

const NEEDS_SELECTION = "Selecciona registros en la lista";
const date = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";

function BranchDialog({
  branches,
  onClose,
  onSave,
}: {
  branches: { value: string; label: string }[];
  onClose: () => void;
  onSave: (branchId: string) => void;
}) {
  const [branchId, setBranchId] = useState(branches[0]?.value ?? "");
  return (
    <FormDialog title="Cambiar de sucursal" onClose={onClose}>
      <label className="mb-3 flex flex-col gap-1 text-sm">
        <span className="font-medium">Sucursal</span>
        <select className="select select-sm w-full" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
          {branches.map((branch) => (
            <option key={branch.value} value={branch.value}>
              {branch.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!branchId} onClick={() => onSave(branchId)}>
          Cambiar
        </button>
      </div>
    </FormDialog>
  );
}

/** Menú de engrane: exportar, importar y, sobre los seleccionados, dar de baja, reactivar o cambiar de sucursal. */
function FleetActions({
  kind,
  selection,
  branches,
  can,
}: {
  kind: FleetKind;
  selection: ListSelection;
  branches: { value: string; label: string }[];
  can: { import: boolean; update: boolean; retire: boolean };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);
  const [moving, setMoving] = useState(false);
  const texts = FLEET_TEXTS[kind];
  const disabled = !selection.ids.length;

  const finish = (message: string) => {
    toast.success(message);
    selection.clear();
    router.refresh();
  };
  const exportFile = () => {
    const params = new URLSearchParams({ entity: kind, kind: "export" });
    for (const key of FLEET_EXPORT_FILTERS) searchParams.getAll(key).forEach((value) => value && params.append(key, value));
    selection.ids.forEach((id) => params.append("ids", id));
    const link = document.createElement("a");
    link.href = `${FLEET_DOWNLOAD_PATH}?${params.toString()}`;
    link.click();
  };
  const bulk = async (action: "retire" | "reactivate" | "branch", extra: { reason?: string | null; branchId?: string | null } = {}) => {
    const res = await withLoading(bulkFleet(kind, { ids: selection.ids, action, ...extra }), "Guardando...");
    if (!res.success) return modalError(res.message);
    finish(res.message);
  };
  const retire = async () => {
    const reason = await modalPrompt(`¿Por qué se dan de baja ${selection.ids.length} ${texts.many}?`, {
      title: "Dar de baja",
      label: "Motivo",
      minLength: 3,
      maxLength: 500,
    });
    if (reason !== null) await bulk("retire", { reason });
  };

  const actions: ListAction[] = [
    {
      key: "export",
      label: selection.ids.length ? `Exportar seleccionados (${selection.ids.length})` : "Exportar a Excel",
      icon: Download,
      onSelect: exportFile,
    },
  ];
  if (can.import) actions.push({ key: "import", label: "Importar desde Excel", icon: Upload, onSelect: () => setImporting(true) });
  if (can.retire) {
    actions.push(
      { key: "retire", label: "Dar de baja", icon: Ban, onSelect: retire, disabled, hint: NEEDS_SELECTION, separated: true, danger: true },
      { key: "reactivate", label: "Reactivar", icon: ArchiveRestore, onSelect: () => bulk("reactivate"), disabled, hint: NEEDS_SELECTION },
    );
  }
  if (can.update && branches.length > 1)
    actions.push({
      key: "branch",
      label: "Cambiar de sucursal",
      icon: Building2,
      onSelect: () => setMoving(true),
      disabled,
      hint: NEEDS_SELECTION,
      separated: true,
    });

  return (
    <>
      <ListActionsMenu actions={actions} />
      {importing && (
        <ImportDialog
          title={`Importar ${texts.many}`}
          templateHref={fleetTemplateHref(kind)}
          keyLabel="Código"
          itemsLabel={texts.many}
          review={(formData) => reviewFleetImport(kind, formData)}
          apply={(formData) => applyFleetImport(kind, formData)}
          onClose={() => setImporting(false)}
          onImported={(_summary, message) => {
            setImporting(false);
            finish(message);
          }}
        />
      )}
      {moving && (
        <BranchDialog
          branches={branches}
          onClose={() => setMoving(false)}
          onSave={(branchId) => {
            setMoving(false);
            bulk("branch", { branchId });
          }}
        />
      )}
    </>
  );
}

/** Lista de vehículos, remolques o choferes: buscador, filtros, orden, vencimientos y si están listos para la Carta Porte. */
export default function FleetList({
  kind,
  records,
  total,
  page,
  limit,
  branches,
  vehicleConfigs,
  can,
}: {
  kind: FleetKind;
  records: IFleetRecord[];
  total: number;
  page: number;
  limit: number;
  branches: { value: string; label: string }[];
  vehicleConfigs: { value: string; label: string }[];
  can: { create: boolean; import: boolean; update: boolean; retire: boolean };
}) {
  const searchParams = useSearchParams();
  const texts = FLEET_TEXTS[kind];
  const detailHref = (id: string) => listHref(FLEET_PATHS[kind], searchParams, { id });
  // Las acciones en lote son sobre lo seleccionado de la página (sin "todos los que cumplen el filtro")
  const selection = useListSelection(
    records.map((record) => record.id),
    records.length,
    searchParams.toString(),
  );
  const filterGroups: FilterGroup[] = [
    { key: "branchId", label: "Sucursal", options: branches },
    {
      key: "status",
      label: "Estado",
      options: (["active", kind === "drivers" ? "suspended" : "maintenance", "retired"] as const).map((value) => ({
        value,
        label: FLEET_STATUS_LABELS[value],
      })),
    },
    ...(kind !== "trailers"
      ? [
          {
            key: "expiring",
            label: "Vencimientos",
            options: [
              { value: "soon", label: "Vence pronto" },
              { value: "expired", label: "Vencidos" },
            ],
          },
        ]
      : []),
    ...(kind === "vehicles"
      ? [
          {
            key: "ownership",
            label: "Propiedad",
            options: [
              { value: "own", label: "Propios" },
              { value: "leased", label: "Arrendados" },
            ],
          },
          { key: "vehicleConfig", label: "Configuración", options: vehicleConfigs.map((item) => ({ value: item.value, label: item.value })) },
        ]
      : []),
    ...(kind === "drivers"
      ? [
          {
            key: "external",
            label: "Tipo",
            options: [
              { value: "false", label: "Propios" },
              { value: "true", label: "Externos" },
            ],
          },
        ]
      : []),
  ];
  const search =
    kind === "drivers"
      ? "Buscar por código, nombre, RFC, licencia o teléfono..."
      : "Buscar por código, placa, descripción, marca" + (kind === "vehicles" ? ", modelo o VIN..." : "...");

  return (
    <ListLayout>
      <PageTitle title={texts.title} />
      <ListToolbar
        createLabel="Nuevo"
        createHref={can.create ? newFleetHref(kind) : undefined}
        filterGroups={filterGroups}
        searchPlaceholder={search}
        actions={<FleetActions kind={kind} selection={selection} branches={branches} can={can} />}
      />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton columns={8} checkbox />}>
          {!records.length ? (
            <StateMessage message={texts.empty} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <SelectionBar selection={selection} noun={texts.many} />
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <th className="w-8">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm"
                        aria-label="Seleccionar la página"
                        checked={selection.allOnPage}
                        ref={(input) => {
                          if (input) input.indeterminate = selection.someOnPage;
                        }}
                        onChange={selection.togglePage}
                      />
                    </th>
                    <SortableHeader field="code" label="Código" />
                    {kind === "drivers" ? (
                      <>
                        <SortableHeader field="name" label="Nombre" />
                        <SortableHeader field="rfc" label="RFC" />
                        <th>Licencia</th>
                      </>
                    ) : (
                      <>
                        <SortableHeader field="description" label="Descripción" />
                        <SortableHeader field="plate" label="Placa" />
                        {kind === "vehicles" ? (
                          <SortableHeader field="vehicleConfig" label="Configuración" />
                        ) : (
                          <SortableHeader field="subtype" label="Subtipo" />
                        )}
                      </>
                    )}
                    <th>Sucursal</th>
                    {kind !== "trailers" && <SortableHeader field="nextExpiry" label="Próximo vencimiento" />}
                    <th>Carta Porte</th>
                    <SortableHeader field="status" label="Estado" />
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => (
                    <tr
                      key={record.id}
                      className={`hover:bg-base-200 ${selection.isSelected(record.id) ? "bg-base-200" : ""} ${record.status === "retired" ? "opacity-60" : ""}`}
                    >
                      <td>
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          aria-label={`Seleccionar ${record.code}`}
                          checked={selection.allMatching || selection.isSelected(record.id)}
                          onChange={() => selection.toggle(record.id)}
                        />
                      </td>
                      <td className="whitespace-nowrap">
                        <Link href={detailHref(record.id)} className="link link-hover font-mono text-sm">
                          {record.code}
                        </Link>
                      </td>
                      {kind === "drivers" ? (
                        <>
                          <td className="font-medium">
                            {(record as IDriver).name}
                            {(record as IDriver).external && <span className="badge badge-ghost badge-xs ml-1">Externo</span>}
                          </td>
                          <td className="font-mono text-xs">{(record as IDriver).rfc ?? "-"}</td>
                          <td className="text-xs">{(record as IDriver).licenseNumber ?? "-"}</td>
                        </>
                      ) : (
                        <>
                          <td className="font-medium">{(record as IVehicle | ITrailer).description}</td>
                          <td className="font-mono text-xs">{(record as IVehicle | ITrailer).plate}</td>
                          <td className="text-xs">
                            {kind === "vehicles" ? ((record as IVehicle).vehicleConfig ?? "-") : ((record as ITrailer).subtype ?? "-")}
                          </td>
                        </>
                      )}
                      <td className="text-sm">{record.branchName ?? "-"}</td>
                      {kind !== "trailers" && (
                        <td className="whitespace-nowrap">
                          {record.nextExpiry ? (
                            <span className={`badge badge-soft badge-sm ${EXPIRY_BADGE[record.expiryState]}`} title={EXPIRY_LABELS[record.expiryState]}>
                              {date(record.nextExpiry)}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                      )}
                      <td>
                        {record.cartaPorteReady ? (
                          <span className="badge badge-success badge-soft badge-sm">Lista</span>
                        ) : (
                          <span className="badge badge-warning badge-soft badge-sm" title={record.cartaPorteMissing.join(", ")}>
                            Falta información
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`badge badge-soft badge-sm ${FLEET_STATUS_BADGE[record.status]}`}>{FLEET_STATUS_LABELS[record.status]}</span>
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
