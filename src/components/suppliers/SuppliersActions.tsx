"use client";

import { Archive, ArchiveRestore, Download, Trash2, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applySuppliersImport, deleteSuppliers, reviewSuppliersImport, setSuppliersActive } from "@/app/actions/suppliers-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import ListActionsMenu, { type ListAction } from "@/components/ui/list/ListActionsMenu";
import type { ListSelection } from "@/components/ui/list/useListSelection";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { parseSupplierFilters } from "@/lib/suppliers/filters";
import type { SupplierTarget } from "@/lib/suppliers/interface";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { SUPPLIER_EXPORT_FILTERS, SUPPLIERS_DOWNLOAD_PATH, suppliersTemplateHref } from "@/lib/suppliers/routes";

const NEEDS_SELECTION = "Selecciona proveedores en la lista";

// Menú de engrane de la lista de proveedores.
//   Tarjetas: Exportar e Importar.
//   Lista (tabla): además Archivar, Reactivar y Eliminar sobre los seleccionados.
// Según los permisos del usuario (el back también lo valida): importar pide crear y editar; archivar y reactivar,
// editar con el campo Activo editable; eliminar, el permiso de eliminar.
export default function SuppliersActions({
  view,
  access,
  selection,
}: {
  view: "cards" | "table";
  access: IModuleAccess;
  selection: ListSelection;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);
  const withSelection = view === "table" && selection.count > 0;

  // Seleccionados, o todos los que cumplen el filtro con cuántos se ven en pantalla
  const target = (): SupplierTarget =>
    selection.allMatching ? { filters: { ...parseSupplierFilters(searchParams) }, expected: selection.total } : { ids: selection.ids };

  const finish = (message: string) => {
    toast.success(message);
    selection.clear();
    router.refresh();
  };

  const exportFile = () => {
    // Respeta los filtros de la lista; con selección (no "todos"), solo los seleccionados
    const params = new URLSearchParams({ kind: "export" });
    for (const key of SUPPLIER_EXPORT_FILTERS) searchParams.getAll(key).forEach((value) => value && params.append(key, value));
    if (withSelection && !selection.allMatching) selection.ids.forEach((id) => params.append("ids", id));
    // Descarga de archivo (route handler con attachment): un enlace temporal, no una navegación del router
    const link = document.createElement("a");
    link.href = `${SUPPLIERS_DOWNLOAD_PATH}?${params.toString()}`;
    link.click();
  };

  const setActive = async (active: boolean) => {
    const count = selection.count;
    if (selection.allMatching) {
      const ok = await modalConfirm(`¿${active ? "Reactivar" : "Archivar"} los ${count} proveedores que cumplen el filtro?`, {
        confirmText: active ? "Reactivar" : "Archivar",
      });
      if (!ok) return;
    }
    const res = await withLoading(setSuppliersActive(target(), active), active ? "Reactivando..." : "Archivando...");
    if (!res.success) return modalError(res.message);
    finish(res.message);
  };

  const remove = async () => {
    const count = selection.count;
    const ok = await modalConfirm(
      `Se eliminarán ${count} proveedores. No se puede deshacer.\nLos que ya tienen compras, facturas o pagos no se eliminan: podrás archivarlos.`,
      { title: `¿Eliminar ${count} proveedores?`, confirmText: "Eliminar", danger: true },
    );
    if (!ok) return;
    const res = await withLoading(deleteSuppliers(target()), "Eliminando...");
    if (!res.success || !res.data) return modalError(res.message);

    const { blocked } = res.data;
    if (!blocked.length) return finish(res.message);
    selection.clear();
    router.refresh();
    const list = blocked
      .slice(0, 10)
      .map((supplier) => `• ${supplier.code} ${supplier.name}: ${supplier.reason}`)
      .join("\n");
    const archive = await modalConfirm(`${list}${blocked.length > 10 ? `\n…y ${blocked.length - 10} más` : ""}`, {
      title: `${res.message}. ¿Archivarlos?`,
      confirmText: "Archivar",
      cancelText: "No",
    });
    if (!archive) return;
    const archived = await withLoading(setSuppliersActive({ ids: blocked.map((supplier) => supplier.id) }, false), "Archivando...");
    if (!archived.success) return modalError(archived.message);
    finish(archived.message);
  };

  const actions: ListAction[] = [
    {
      key: "export",
      label: withSelection && !selection.allMatching ? `Exportar seleccionados (${selection.count})` : "Exportar a Excel",
      icon: Download,
      onSelect: exportFile,
    },
  ];
  const canImport = access.create && access.update;
  const canArchive = access.update && !access.fields.active;
  if (canImport) actions.push({ key: "import", label: "Importar desde Excel", icon: Upload, onSelect: () => setImporting(true) });
  if (view === "table") {
    const disabled = !withSelection;
    if (canArchive) {
      actions.push(
        { key: "archive", label: "Archivar", icon: Archive, onSelect: () => setActive(false), disabled, hint: NEEDS_SELECTION, separated: true },
        { key: "restore", label: "Reactivar", icon: ArchiveRestore, onSelect: () => setActive(true), disabled, hint: NEEDS_SELECTION },
      );
    }
    if (access.delete) {
      actions.push({ key: "delete", label: "Eliminar", icon: Trash2, onSelect: remove, danger: true, disabled, hint: NEEDS_SELECTION, separated: true });
    }
  }

  return (
    <>
      <ListActionsMenu actions={actions} />
      {importing && (
        <ImportDialog
          title="Importar proveedores"
          templateHref={suppliersTemplateHref}
          keyLabel="Código"
          itemsLabel="proveedores"
          review={reviewSuppliersImport}
          apply={applySuppliersImport}
          onClose={() => setImporting(false)}
          onImported={(_summary, message) => {
            setImporting(false);
            finish(message);
          }}
        />
      )}
    </>
  );
}
