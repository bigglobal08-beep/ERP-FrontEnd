"use client";

import { Package } from "lucide-react";
import { useState } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IVisit } from "@/lib/logistics/interface";

/** Lo que se lleva o recoge no se lista en la tarjeta: se abre en un diálogo. */
export default function ProductsButton({ visit, size = "xs" }: { visit: Pick<IVisit, "folio" | "items" | "destination">; size?: "xs" | "sm" }) {
  const [open, setOpen] = useState(false);
  if (!visit.items.length) return null;
  return (
    <>
      <button type="button" className={`btn btn-ghost self-start ${size === "xs" ? "btn-xs -ml-2" : "btn-sm -ml-3"}`} onClick={() => setOpen(true)}>
        <Package className={size === "xs" ? "size-3" : "size-4"} aria-hidden="true" />
        {visit.items.length === 1 ? "Ver producto" : `Ver ${visit.items.length} productos`}
      </button>
      {open && (
        <FormDialog title={`Productos · ${visit.folio}`} onClose={() => setOpen(false)}>
          <p className="mb-2 text-sm font-semibold">{visit.destination.name}</p>
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="text-right">Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {visit.items.map((item, index) => (
                <tr key={index}>
                  <td className="break-words whitespace-normal">{item.description}</td>
                  <td className="text-right tabular-nums">{item.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </FormDialog>
      )}
    </>
  );
}
