"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { applyInitialLoad, reviewInitialLoad } from "@/app/actions/inventory-actions";
import ImportDialog from "@/components/ui/import/ImportDialog";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IInventoryWarehouse } from "@/lib/inventory/interface";
import { initialLoadTemplateHref } from "@/lib/inventory/routes";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

/** Carga inicial por Excel: primero el almacén y la fecha; luego la importación de siempre (revisar y confirmar). */
export default function InitialLoadImport({ warehouses, onClose }: { warehouses: IInventoryWarehouse[]; onClose: () => void }) {
  const router = useRouter();
  const options = warehouses.filter((item) => item.active && item.type !== "transit");
  const [warehouseId, setWarehouseId] = useState(options[0]?.id ?? "");
  const [date, setDate] = useState(today());
  const [step, setStep] = useState<"setup" | "file">("setup");
  const warehouse = options.find((item) => item.id === warehouseId);

  if (step === "file" && warehouse) {
    return (
      <ImportDialog
        title={`Carga inicial · ${warehouse.code} ${warehouse.name}`}
        templateHref={initialLoadTemplateHref}
        keyLabel="SKU"
        itemsLabel="renglones"
        warningTitle="Estos productos ya tienen existencia en el almacén. Si sigues, lo del archivo se suma: revisa que no sea una carga repetida."
        warningConfirm="Ya lo revisé: sumar a la existencia actual"
        review={reviewInitialLoad.bind(null, warehouse.id, date)}
        apply={applyInitialLoad.bind(null, warehouse.id, date)}
        onClose={onClose}
        onImported={(_summary, message) => {
          onClose();
          toast.success(message);
          router.refresh();
        }}
      />
    );
  }

  return (
    <FormDialog title="Carga inicial por Excel" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label className="form-control">
          <span className="label-text mb-1 text-sm">Almacén *</span>
          <select className="select select-sm w-full" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}>
            {options.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} · {item.name} {item.branchName ? `(${item.branchName})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-sm">Fecha de la carga *</span>
          <input type="date" className="input input-sm w-full" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <p className="text-base-content/60 text-xs">Al confirmar se crea la carga inicial del almacén y se aplica: o entran todas las filas o ninguna.</p>
        <button type="button" className="btn btn-neutral btn-sm" disabled={!warehouse || !date} onClick={() => setStep("file")}>
          Continuar
        </button>
      </div>
    </FormDialog>
  );
}
