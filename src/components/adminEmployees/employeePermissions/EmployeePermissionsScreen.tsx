"use client";

import { Info, ListChecks, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { savePermissionTemplate } from "@/app/actions/employee-permissions-actions";
import Pagination from "@/components/ui/list/Pagination";
import SelectionBar from "@/components/ui/list/SelectionBar";
import useListSelection from "@/components/ui/list/useListSelection";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  LOCK_LABELS,
  readableSectionList,
  type IEmployeePermissionRow,
  type IEmployeePermissionsExtra,
  type IEmployeePermissionsFilter,
  type IPermissionTemplate,
} from "@/lib/adminEmployees/employeePermissions";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import type { IPermissionModule, ITenantPermissions, ITenantUser } from "@/lib/tenantUsers/interface";
import { EmployeeSelectionFilters, SelectionFooter, useSelectionFilter, useUpdateParams } from "../employeeSelection";
import EmployeePermissionsDialog, { applyTemplate, type PermissionsTarget } from "./EmployeePermissionsDialog";
import TopError from "@/components/ui/form/TopError";
import RhPermissionsForm from "./RhPermissionsForm";

export type EmployeePermissionsTab = "employees" | "template";

const FILTER_KEYS = ["search", "departmentId", "positionId", "branchId"] as const;

type Actor = Pick<ITenantUser, "role" | "permissions">;

function Tabs({ tab }: { tab: EmployeePermissionsTab }) {
  const update = useUpdateParams();
  const tabs: { value: EmployeePermissionsTab; label: string }[] = [
    { value: "employees", label: "Empleados" },
    { value: "template", label: "Plantilla base" },
  ];
  return (
    <div role="tablist" className="tabs tabs-border mb-3 overflow-x-auto">
      {tabs.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={tab === item.value}
          className={`tab whitespace-nowrap ${tab === item.value ? "tab-active" : ""}`}
          // Cada pestaña empieza sin filtros
          onClick={() => update({ tab: item.value === "template" ? "template" : "" }, true)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** "N secciones" con el detalle en un popover (en la capa superior: la tabla con scroll no lo recorta). */
function SectionsCell({ row, catalog }: { row: IEmployeePermissionRow; catalog: IPermissionModule[] }) {
  if (row.locked === "owner") return <span className="text-base-content/70 text-sm">Todas</span>;
  if (!row.sections) return <span className="text-base-content/50 text-sm">Ninguna</span>;
  const id = `rh-sections-${row.id}`;
  const list = readableSectionList(row.permissions, catalog);
  return (
    <>
      <button
        type="button"
        className="link link-hover text-sm whitespace-nowrap"
        popoverTarget={id}
        style={{ anchorName: `--${id}` } as React.CSSProperties}
        // No abre el editor de la fila
        onClick={(event) => event.stopPropagation()}
      >
        {row.sections === 1 ? "1 sección" : `${row.sections} secciones`}
      </button>
      <div
        id={id}
        popover="auto"
        className="dropdown rounded-box border-base-300 bg-base-100 w-72 border p-3 text-sm shadow-md"
        style={{ positionAnchor: `--${id}` } as React.CSSProperties}
        onClick={(event) => event.stopPropagation()}
      >
        <ul className="flex flex-col gap-1.5">
          {list.map((section) => (
            <li key={section.key}>
              <span className="font-medium">{section.label}</span>
              <span className="text-base-content/60 block text-xs">
                {section.actions.length ? `Ver, ${section.actions.join(", ")}` : "Solo ver"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function StatusChip({ row }: { row: IEmployeePermissionRow }) {
  if (row.locked)
    return <span className="badge badge-soft badge-neutral badge-sm whitespace-nowrap">{LOCK_LABELS[row.locked]}</span>;
  if (!row.sections) return <span className="badge badge-ghost badge-sm whitespace-nowrap">Sin permisos de RH</span>;
  if (row.matchesTemplate) return <span className="badge badge-soft badge-success badge-sm">Plantilla</span>;
  return <span className="badge badge-soft badge-neutral badge-sm whitespace-nowrap">A la medida</span>;
}

function EmployeesTab({
  rows,
  total,
  page,
  limit,
  error,
  extra,
  options,
  withBranches,
  canUpdate,
  catalog,
  actor,
  template,
}: {
  rows: IEmployeePermissionRow[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  extra: IEmployeePermissionsExtra;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  canUpdate: boolean;
  catalog: IPermissionModule[];
  actor: Actor;
  template: ITenantPermissions | null;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<PermissionsTarget | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const filter: IEmployeePermissionsFilter = useSelectionFilter(FILTER_KEYS);
  // El dueño y uno mismo no se pueden marcar (el back los salta); la selección se conserva entre páginas
  const selection = useListSelection(
    rows.filter((row) => !row.locked).map((row) => row.id),
    total,
    JSON.stringify(filter),
  );
  const selected = (): PermissionsTarget =>
    selection.allMatching ? { kind: "filter", filter, count: total } : { kind: "ids", ids: selection.ids };

  const handlers = {
    onDone: () => {
      setSelectionError(null);
      selection.clear();
      router.refresh();
    },
    onSelectionError: setSelectionError,
    onConflict: () => router.refresh(),
  };

  return (
    <>
      {extra.withoutUser > 0 && (
        <div role="status" className="alert alert-soft mb-3 text-sm">
          <Info className="size-4" aria-hidden="true" />
          <span>
            {extra.withoutUser === 1
              ? "1 empleado activo no tiene usuario: entra con su NIP y no lleva permisos. Para darle permisos, lígale un usuario desde su expediente."
              : `${extra.withoutUser} empleados activos no tienen usuario: entran con su NIP y no llevan permisos. Para darles permisos, lígales un usuario desde su expediente.`}
          </span>
        </div>
      )}
      <EmployeeSelectionFilters options={options} withBranches={withBranches} />
      <TopError message={selectionError} />

      <PendingSwap skeleton={<TableSkeleton columns={8} rows={8} checkbox={canUpdate} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No se encontraron empleados activos con usuario con estos filtros." />
        ) : (
          <>
            {canUpdate && <SelectionBar selection={selection} noun="empleados" />}
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    {canUpdate && (
                      <th className="w-0">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          aria-label="Seleccionar la página"
                          checked={selection.allMatching || selection.allOnPage}
                          ref={(input) => {
                            if (input) input.indeterminate = !selection.allMatching && selection.someOnPage;
                          }}
                          onChange={selection.togglePage}
                        />
                      </th>
                    )}
                    <th className="text-right">No.</th>
                    <th>Nombre</th>
                    <th>Usuario</th>
                    <th>Departamento</th>
                    <th>Puesto</th>
                    <th>Permisos de RH</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const checked = !row.locked && (selection.allMatching || selection.isSelected(row.id));
                    const open = () => setDialog({ kind: "one", id: row.id, name: row.name, permissions: row.permissions });
                    return (
                      <tr
                        key={row.id}
                        className={`${row.locked ? "" : "hover:bg-base-200 cursor-pointer"} ${checked ? "bg-base-200" : ""}`}
                        onClick={row.locked ? undefined : open}
                      >
                        {canUpdate && (
                          <td onClick={(event) => event.stopPropagation()}>
                            {!row.locked && (
                              <input
                                type="checkbox"
                                className="checkbox checkbox-sm"
                                aria-label={`Seleccionar a ${row.name}`}
                                checked={checked}
                                disabled={selection.allMatching}
                                onChange={() => selection.toggle(row.id)}
                              />
                            )}
                          </td>
                        )}
                        <td className="text-right tabular-nums">{row.employeeNumber}</td>
                        <td className="font-medium">
                          {row.locked ? (
                            row.name
                          ) : (
                            <button
                              type="button"
                              className="link link-hover text-left"
                              onClick={(event) => {
                                event.stopPropagation();
                                open();
                              }}
                            >
                              {row.name}
                            </button>
                          )}
                        </td>
                        <td>
                          <span className="block">{row.user.name}</span>
                          <span className="text-base-content/60 block text-xs break-all">{row.user.email}</span>
                          {!row.user.active && <span className="badge badge-ghost badge-xs mt-0.5">Inactivo</span>}
                        </td>
                        <td>{row.department?.name ?? "-"}</td>
                        <td>{row.position?.name ?? "-"}</td>
                        <td>
                          <SectionsCell row={row} catalog={catalog} />
                        </td>
                        <td>
                          <StatusChip row={row} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {canUpdate && (
        <SelectionFooter count={selection.count} onClear={selection.clear}>
          <span className={template ? "" : "tooltip"} data-tip={template ? undefined : "Primero guarda la plantilla base"}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!template}
              onClick={() => applyTemplate(selected(), handlers)}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Aplicar plantilla
            </button>
          </span>
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(selected())}>
            <ListChecks className="size-4" aria-hidden="true" />
            Asignar permisos…
          </button>
        </SelectionFooter>
      )}

      {dialog && (
        <EmployeePermissionsDialog
          target={dialog}
          catalog={catalog}
          actor={actor}
          template={template}
          readOnly={!canUpdate}
          onClose={() => setDialog(null)}
          {...handlers}
        />
      )}
    </>
  );
}

function TemplateTab({
  template,
  catalog,
  actor,
  canUpdate,
  timeZone,
}: {
  template: IPermissionTemplate | null;
  catalog: IPermissionModule[];
  actor: Actor;
  canUpdate: boolean;
  timeZone: string;
}) {
  const router = useRouter();
  const [topError, setTopError] = useState<string | null>(null);

  const save = async (permissions: ITenantPermissions) => {
    const ok = await modalConfirm(
      "La plantilla base se guarda con estos permisos. Los usuarios que ya están ligados no cambian.",
      {
        title: "¿Guardar la plantilla?",
        confirmText: "Guardar",
      },
    );
    if (!ok) return false;
    setTopError(null);
    const res = await withLoading(savePermissionTemplate(permissions), "Guardando plantilla...");
    if (res.success) {
      router.refresh();
      await modalSuccess(res.message);
      return true;
    }
    if (res.status === 400) {
      setTopError(res.fieldErrors?.length ? res.fieldErrors.map((error) => error.message).join(" ") : res.message);
      return false;
    }
    if (res.status === 409) router.refresh();
    await modalError(res.message);
    return false;
  };

  return (
    <>
      <p className="text-base-content/70 mb-3 text-sm">
        La recibe un usuario cuando se liga a un empleado, si no tiene ningún permiso de RH. Guardarla no cambia a los que ya
        están ligados; para eso selecciónalos y usa &quot;Aplicar plantilla&quot;.
      </p>
      {!template ? (
        <StateMessage variant="error" message="No se pudo cargar la plantilla base." />
      ) : (
        <>
          <RhPermissionsForm
            // Otra versión guardada: el editor vuelve a empezar con ella
            key={template.updatedAt ?? "new"}
            catalog={catalog}
            actor={actor}
            initial={template.permissions}
            readOnly={!canUpdate}
            guardUnsaved={canUpdate}
            topError={topError}
            submitLabel="Guardar"
            onSubmit={save}
          />
          <p className="text-base-content/60 mt-3 text-xs">
            {template.updatedAt
              ? `Última modificación: ${template.updatedBy?.name || "Sin nombre"}, ${formatDateTimeIn(template.updatedAt, timeZone)}`
              : "Todavía no se guarda ninguna plantilla."}
          </p>
        </>
      )}
    </>
  );
}

/**
 * Permisos de empleados: permisos de RH del usuario ligado a cada empleado, de uno o varios a la vez, y la plantilla
 * base. Los permisos de otros módulos del usuario no se tocan.
 */
export default function EmployeePermissionsScreen(
  props: {
    tab: EmployeePermissionsTab;
    catalog: IPermissionModule[];
    catalogError: string | null;
    actor: Actor;
    canUpdate: boolean;
    template: IPermissionTemplate | null;
    timeZone: string;
  } & (
    | ({ tab: "employees" } & Omit<Parameters<typeof EmployeesTab>[0], "catalog" | "actor" | "canUpdate" | "template">)
    | { tab: "template" }
  ),
) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Permisos de empleados" />
      <Tabs tab={props.tab} />
      {props.catalogError ? (
        <StateMessage variant="error" message={props.catalogError} />
      ) : !props.catalog.length ? (
        <StateMessage message="No hay secciones de permisos de RH." />
      ) : props.tab === "employees" ? (
        <EmployeesTab {...props} template={props.template?.permissions ?? null} />
      ) : (
        <TemplateTab
          template={props.template}
          catalog={props.catalog}
          actor={props.actor}
          canUpdate={props.canUpdate}
          timeZone={props.timeZone}
        />
      )}
    </PendingNavigationRoot>
  );
}
