"use client";

import { Archive, ArchiveRestore, Download, Tag, Trash2, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applyProductsImport, deleteProducts, reviewProductsImport, setProductsActive } from "@/app/actions/products-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import LabelPrintDialog from "@/components/ui/labels/LabelPrintDialog";
import ListActionsMenu, { type ListAction } from "@/components/ui/list/ListActionsMenu";
import type { ListSelection } from "@/components/ui/list/useListSelection";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { parseProductFilters } from "@/lib/products/filters";
import type { IProduct, ProductTarget } from "@/lib/products/interface";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { PRODUCT_EXPORT_FILTERS, PRODUCTS_DOWNLOAD_PATH, productsTemplateHref } from "@/lib/products/routes";

const NEEDS_SELECTION = "Selecciona productos en la lista";

// Menú de engrane de la lista de productos.
//   Tarjetas: Exportar e Importar.
//   Lista (tabla): además Archivar, Reactivar y Eliminar sobre los seleccionados.
// Según los permisos del usuario (el back también lo valida): importar pide crear y editar; archivar y reactivar,
// editar con el campo Activo editable; eliminar, el permiso de eliminar.
export default function ProductsActions({
  view,
  access,
  selection,
  products,
}: {
  view: "cards" | "table";
  access: IModuleAccess;
  selection: ListSelection;
  // Los de la página: de ahí salen los nombres para las etiquetas
  products: IProduct[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);
  const [labeling, setLabeling] = useState(false);
  const withSelection = view === "table" && selection.count > 0;

  // Seleccionados, o todos los que cumplen el filtro con cuántos se ven en pantalla
  const target = (): ProductTarget =>
    selection.allMatching ? { filters: parseProductFilters(searchParams), expected: selection.total } : { ids: selection.ids };

  const finish = (message: string) => {
    toast.success(message);
    selection.clear();
    router.refresh();
  };

  const exportFile = () => {
    // Respeta los filtros de la lista; con selección (no "todos"), solo los seleccionados
    const params = new URLSearchParams({ kind: "export" });
    for (const key of PRODUCT_EXPORT_FILTERS) searchParams.getAll(key).forEach((value) => value && params.append(key, value));
    if (withSelection && !selection.allMatching) selection.ids.forEach((id) => params.append("ids", id));
    // Descarga de archivo (route handler con attachment): un enlace temporal, no una navegación del router
    const link = document.createElement("a");
    link.href = `${PRODUCTS_DOWNLOAD_PATH}?${params.toString()}`;
    link.click();
  };

  const setActive = async (active: boolean) => {
    const count = selection.count;
    if (selection.allMatching) {
      const ok = await modalConfirm(`¿${active ? "Reactivar" : "Archivar"} los ${count} productos que cumplen el filtro?`, {
        confirmText: active ? "Reactivar" : "Archivar",
      });
      if (!ok) return;
    }
    const res = await withLoading(setProductsActive(target(), active), active ? "Reactivando..." : "Archivando...");
    if (!res.success) return modalError(res.message);
    finish(res.message);
  };

  const remove = async () => {
    const count = selection.count;
    const ok = await modalConfirm(
      `Se eliminarán ${count} productos con sus imágenes. No se puede deshacer.\nLos que ya se usaron en otros documentos no se eliminan: podrás archivarlos.`,
      { title: `¿Eliminar ${count} productos?`, confirmText: "Eliminar", danger: true },
    );
    if (!ok) return;
    const res = await withLoading(deleteProducts(target()), "Eliminando...");
    if (!res.success || !res.data) return modalError(res.message);

    const { blocked } = res.data;
    if (!blocked.length) return finish(res.message);
    selection.clear();
    router.refresh();
    const list = blocked
      .slice(0, 10)
      .map((product) => `• ${product.sku ? `${product.sku} ` : ""}${product.name}: ${product.reason}`)
      .join("\n");
    const archive = await modalConfirm(`${list}${blocked.length > 10 ? `\n…y ${blocked.length - 10} más` : ""}`, {
      title: `${res.message}. ¿Archivarlos?`,
      confirmText: "Archivar",
      cancelText: "No",
    });
    if (!archive) return;
    const archived = await withLoading(setProductsActive({ ids: blocked.map((product) => product.id) }, false), "Archivando...");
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
    actions.push({
      key: "labels",
      label: "Imprimir etiquetas",
      icon: Tag,
      onSelect: () => setLabeling(true),
      disabled: disabled || selection.allMatching,
      hint: selection.allMatching ? "Selecciona los productos de la página: no se imprimen todos los del filtro" : NEEDS_SELECTION,
    });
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
      {labeling && (
        <LabelPrintDialog
          type="label-product"
          rows={products.filter((product) => selection.isSelected(product.id)).map((product) => ({ id: product.id, name: product.name, detail: product.sku ?? undefined, copies: 1 }))}
          onClose={() => setLabeling(false)}
        />
      )}
      {importing && (
        <ImportDialog
          title="Importar productos"
          templateHref={productsTemplateHref}
          review={reviewProductsImport}
          apply={applyProductsImport}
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
