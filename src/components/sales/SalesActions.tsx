"use client";

import { Download, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applySalesImport, reviewSalesImport } from "@/app/actions/sales-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import ListActionsMenu, { type ListAction } from "@/components/ui/list/ListActionsMenu";
import { SALES_DOWNLOAD_PATH, salesTemplateHref, type SaleView } from "@/lib/sales/routes";

// Acciones de la lista de Cotizaciones o Pedidos: exportar lo filtrado (una fila por renglón) e importar
// cotizaciones en borrador desde la plantilla (solo en Cotizaciones y con permiso de crearlas).
export default function SalesActions({ view, canImport }: { view: SaleView; canImport: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);

  const exportFile = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    params.delete("limit");
    params.delete("id");
    params.set("kind", "export");
    params.set("view", view);
    const link = document.createElement("a");
    link.href = `${SALES_DOWNLOAD_PATH}?${params.toString()}`;
    link.click();
  };

  const actions: ListAction[] = [{ key: "export", label: "Exportar a Excel", icon: Download, onSelect: exportFile }];
  if (canImport && view === "quotations") actions.push({ key: "import", label: "Importar cotizaciones", icon: Upload, onSelect: () => setImporting(true) });

  return (
    <>
      <ListActionsMenu actions={actions} />
      {importing && (
        <ImportDialog
          title="Importar cotizaciones de venta"
          templateHref={salesTemplateHref}
          keyLabel="Cotización"
          itemsLabel="cotizaciones"
          review={reviewSalesImport}
          apply={applySalesImport}
          onClose={() => setImporting(false)}
          onImported={(_summary, message) => {
            setImporting(false);
            toast.success(message);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
