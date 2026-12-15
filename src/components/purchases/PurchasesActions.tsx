"use client";

import { Download, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applyPurchasesImport, reviewPurchasesImport } from "@/app/actions/purchases-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import ListActionsMenu, { type ListAction } from "@/components/ui/list/ListActionsMenu";
import { PURCHASES_DOWNLOAD_PATH, purchasesTemplateHref, type PurchaseView } from "@/lib/purchases/routes";

// Acciones de la lista de Cotizaciones u Órdenes: exportar lo filtrado (una fila por renglón) e importar
// cotizaciones en borrador desde la plantilla (solo en Cotizaciones y con permiso de crearlas).
export default function PurchasesActions({ view, canImport }: { view: PurchaseView; canImport: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importing, setImporting] = useState(false);

  const exportFile = () => {
    // Mismos parámetros de la URL: el route handler los interpreta igual que la lista
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    params.delete("limit");
    params.delete("id");
    params.set("kind", "export");
    params.set("view", view);
    const link = document.createElement("a");
    link.href = `${PURCHASES_DOWNLOAD_PATH}?${params.toString()}`;
    link.click();
  };

  const actions: ListAction[] = [{ key: "export", label: "Exportar a Excel", icon: Download, onSelect: exportFile }];
  if (canImport && view === "quotations") actions.push({ key: "import", label: "Importar cotizaciones", icon: Upload, onSelect: () => setImporting(true) });

  return (
    <>
      <ListActionsMenu actions={actions} />
      {importing && (
        <ImportDialog
          title="Importar cotizaciones"
          templateHref={purchasesTemplateHref}
          keyLabel="Cotización"
          itemsLabel="cotizaciones"
          review={reviewPurchasesImport}
          apply={applyPurchasesImport}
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
