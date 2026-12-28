"use client";

import {
  Barcode,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Flame,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  applyLocationsImport,
  deleteLocation,
  reviewLocationsImport,
} from "@/app/actions/warehouses-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import LabelPrintDialog from "@/components/ui/labels/LabelPrintDialog";
import ListActionsMenu, {
  type ListAction,
} from "@/components/ui/list/ListActionsMenu";
import {
  modalConfirm,
  modalError,
  withLoading,
} from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import {
  locationConditionLabel,
  locationFunctionLabel,
  MAX_LOCATION_DEPTH,
  type ILocation,
} from "@/lib/warehouses/interface";
import { locationsDownloadHref } from "@/lib/warehouses/routes";
import LocationDialog from "./LocationDialog";

type Dialog = { location: ILocation | null; parentId: string | null } | null;

/**
 * Los eventos de React suben por el árbol de componentes aunque el diálogo esté en <body> (portal): sin esto, guardar
 * una ubicación también enviaría el formulario del almacén.
 */
function StopSubmit({ children }: { children: ReactNode }) {
  return <div onSubmit={(event) => event.stopPropagation()}>{children}</div>;
}

const norm = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Pestaña Ubicaciones del almacén: árbol (Zona › Pasillo › Rack › Nivel...) con búsqueda, alta y edición en diálogo,
 * y Excel. Vive dentro del <form> del almacén: los botones son type="button", Enter en el buscador no envía el
 * formulario y el diálogo se monta en <body> para no anidar formularios.
 */
export default function WarehouseLocations({
  warehouseId,
  warehouseActive,
  locations,
  canManage,
}: {
  warehouseId: string;
  warehouseActive: boolean;
  locations: ILocation[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [hideArchived, setHideArchived] = useState(false);
  // Un almacén chico abre todo el árbol; uno grande empieza contraído
  const [expanded, setExpanded] = useState<Set<string>>(() =>
    locations.length <= 60
      ? new Set(
          locations
            .filter((item) =>
              locations.some((child) => child.parentId === item.id),
            )
            .map((item) => item.id),
        )
      : new Set(),
  );
  const [dialog, setDialog] = useState<Dialog>(null);
  const [importing, setImporting] = useState(false);
  const [labeling, setLabeling] = useState(false);
  const editable = canManage && warehouseActive;

  const { children, byId } = useMemo(() => {
    const map = new Map<string | null, ILocation[]>();
    for (const item of locations) {
      const key = item.parentId;
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    // Las del sistema (Recepción, Embarque) arriba
    map
      .get(null)
      ?.sort((a, b) => Number(!!b.systemKey) - Number(!!a.systemKey));
    return {
      children: map,
      byId: new Map(locations.map((item) => [item.id, item])),
    };
  }, [locations]);

  // Búsqueda: coincidencias y sus ancestros (abiertos para verlas)
  const query = norm(search.trim());
  const { visible, opened } = useMemo(() => {
    const shown = new Set<string>();
    const open = new Set<string>();
    for (const item of locations) {
      if (hideArchived && !item.active) continue;
      if (
        query &&
        !norm(`${item.fullCode} ${item.name} ${item.barcode ?? ""}`).includes(
          query,
        )
      )
        continue;
      shown.add(item.id);
      for (
        let parent = item.parentId ? byId.get(item.parentId) : undefined;
        parent;
        parent = parent.parentId ? byId.get(parent.parentId) : undefined
      ) {
        shown.add(parent.id);
        if (query) open.add(parent.id);
      }
    }
    return { visible: shown, opened: open };
  }, [locations, byId, query, hideArchived]);

  const isOpen = (id: string) => (query ? opened.has(id) : expanded.has(id));
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const withChildren = locations
    .filter((item) => children.has(item.id))
    .map((item) => item.id);

  const remove = async (location: ILocation) => {
    const ok = await modalConfirm(
      `Se eliminará ${location.fullCode} ${location.name}. No se puede deshacer.`,
      {
        title: "¿Eliminar la ubicación?",
        confirmText: "Eliminar",
        danger: true,
      },
    );
    if (!ok) return;
    const res = await withLoading(
      deleteLocation(warehouseId, location.id),
      "Eliminando...",
    );
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const download = (kind: "template" | "export") => {
    // Descarga de archivo (route handler con attachment): un enlace temporal, no una navegación del router
    const link = document.createElement("a");
    link.href = locationsDownloadHref(warehouseId, kind);
    link.click();
  };

  const actions: ListAction[] = [
    {
      key: "export",
      label: "Exportar a Excel",
      icon: Download,
      onSelect: () => download("export"),
    },
    {
      key: "labels",
      label: query ? "Imprimir etiquetas (las que se ven)" : "Imprimir etiquetas",
      icon: Tag,
      onSelect: () => setLabeling(true),
      disabled: !visible.size,
    },
  ];
  if (editable)
    actions.push({
      key: "import",
      label: "Importar desde Excel",
      icon: Upload,
      onSelect: () => setImporting(true),
    });

  const archived = locations.filter((item) => !item.active).length;
  const stopEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.preventDefault();
  };

  const renderNodes = (parentId: string | null) =>
    (children.get(parentId) ?? [])
      .filter((item) => visible.has(item.id))
      .map((item) => {
        const kids = (children.get(item.id) ?? []).some((child) =>
          visible.has(child.id),
        );
        const open = isOpen(item.id);
        const hasChildren = children.has(item.id);
        return (
          <li
            key={item.id}
            role="treeitem"
            aria-expanded={kids ? open : undefined}
            aria-selected={false}
          >
            <div
              className={`hover:bg-base-200 group flex items-center gap-2 rounded-md py-1.5 pr-2 ${item.active ? "" : "opacity-60"}`}
              style={{ paddingLeft: `${(item.depth - 1) * 1.25 + 0.25}rem` }}
            >
              <button
                type="button"
                className={`btn btn-ghost btn-xs btn-square ${kids ? "" : "invisible"}`}
                aria-label={
                  open
                    ? `Contraer ${item.fullCode}`
                    : `Expandir ${item.fullCode}`
                }
                onClick={() => toggle(item.id)}
                disabled={!!query}
              >
                {open ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
              </button>
              <span className="font-mono text-sm font-semibold">
                {item.fullCode}
              </span>
              <span className="min-w-0 truncate text-sm">{item.name}</span>
              <div className="flex flex-wrap items-center gap-1">
                {item.systemKey && (
                  <span
                    className="badge badge-neutral badge-xs gap-1"
                    title="La crea el sistema: no se mueve, archiva ni elimina"
                  >
                    <ShieldCheck className="size-3" />
                    Sistema
                  </span>
                )}
                {item.function !== "storage" && (
                  <span className="badge badge-info badge-soft badge-xs">
                    {locationFunctionLabel(item.function)}
                  </span>
                )}
                {item.condition !== "none" && (
                  <span className="badge badge-warning badge-soft badge-xs gap-1">
                    <Flame className="size-3" />
                    {locationConditionLabel(item.condition)}
                  </span>
                )}
                {item.pickSequence !== null && (
                  <span
                    className="badge badge-ghost badge-xs"
                    title="Orden de surtido"
                  >
                    #{item.pickSequence}
                  </span>
                )}
                {item.barcode && (
                  <span
                    className="badge badge-ghost badge-xs gap-1"
                    title="Código de barras"
                  >
                    <Barcode className="size-3" />
                    {item.barcode}
                  </span>
                )}
                {!item.active && (
                  <span className="badge badge-neutral badge-soft badge-xs">
                    Archivada
                  </span>
                )}
              </div>
              {editable && (
                <div className="ml-auto flex shrink-0 gap-0.5 opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                  {!item.systemKey &&
                    item.active &&
                    item.depth < MAX_LOCATION_DEPTH && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs btn-square"
                        aria-label={`Nueva ubicación dentro de ${item.fullCode}`}
                        title="Nueva ubicación adentro"
                        onClick={() =>
                          setDialog({ location: null, parentId: item.id })
                        }
                      >
                        <Plus className="size-4" />
                      </button>
                    )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs btn-square"
                    aria-label={`Editar ${item.fullCode}`}
                    title="Editar"
                    onClick={() =>
                      setDialog({ location: item, parentId: null })
                    }
                  >
                    <Pencil className="size-4" />
                  </button>
                  {!item.systemKey && !hasChildren && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs btn-square text-error"
                      aria-label={`Eliminar ${item.fullCode}`}
                      title="Eliminar"
                      onClick={() => remove(item)}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
            {kids && open && <ul role="group">{renderNodes(item.id)}</ul>}
          </li>
        );
      });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="input input-sm min-w-0 flex-1 sm:max-w-sm">
          <Search className="size-4 opacity-60" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={stopEnter}
            placeholder="Buscar por código, nombre o código de barras..."
            autoComplete="off"
            aria-label="Buscar ubicaciones"
          />
        </label>
        <label className="label cursor-pointer gap-2 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={hideArchived}
            onChange={(event) => setHideArchived(event.target.checked)}
          />
          Ocultar archivadas
        </label>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            title="Expandir todo"
            aria-label="Expandir todo"
            onClick={() => setExpanded(new Set(withChildren))}
            disabled={!!query}
          >
            <ChevronsUpDown className="size-4" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            title="Contraer todo"
            aria-label="Contraer todo"
            onClick={() => setExpanded(new Set())}
            disabled={!!query}
          >
            <ChevronsDownUp className="size-4" />
          </button>
          <ListActionsMenu actions={actions} />
          {editable && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setDialog({ location: null, parentId: null })}
            >
              <Plus className="size-4" />
              Nueva ubicación
            </button>
          )}
        </div>
      </div>
      <p className="text-base-content/60 text-sm">
        {locations.length} ubicaciones
        {archived ? ` · ${archived} archivadas` : ""}. El código completo une
        los códigos de cada nivel (A-02-03 = zona A, pasillo 02, rack 03).
        {!warehouseActive &&
          " El almacén está archivado: sus ubicaciones no se pueden cambiar."}
      </p>

      {!visible.size ? (
        <StateMessage
          message={
            query
              ? "Ninguna ubicación coincide con la búsqueda."
              : "Sin ubicaciones."
          }
        />
      ) : (
        <ul
          role="tree"
          aria-label="Ubicaciones del almacén"
          className="border-base-300 rounded-box border p-1"
        >
          {renderNodes(null)}
        </ul>
      )}

      {dialog &&
        createPortal(
          <StopSubmit>
            <LocationDialog
              warehouseId={warehouseId}
              location={dialog.location}
              parentId={dialog.parentId}
              locations={locations}
              onClose={() => setDialog(null)}
            />
          </StopSubmit>,
          document.body,
        )}
      {labeling &&
        createPortal(
          <StopSubmit>
            <LabelPrintDialog
              type="label-location"
              rows={locations
                .filter((item) => item.active && visible.has(item.id))
                .map((item) => ({ id: item.id, name: item.fullCode, detail: item.name, copies: 1 }))}
              onClose={() => setLabeling(false)}
            />
          </StopSubmit>,
          document.body,
        )}
      {importing &&
        createPortal(
          <StopSubmit>
            <ImportDialog
              title="Importar ubicaciones"
              templateHref={locationsDownloadHref(warehouseId, "template")}
              keyLabel="Ubicación"
              itemsLabel="ubicaciones"
              review={reviewLocationsImport.bind(null, warehouseId)}
              apply={applyLocationsImport.bind(null, warehouseId)}
              onClose={() => setImporting(false)}
              onImported={(_summary, message) => {
                setImporting(false);
                toast.success(message);
                router.refresh();
              }}
            />
          </StopSubmit>,
          document.body,
        )}
    </section>
  );
}
