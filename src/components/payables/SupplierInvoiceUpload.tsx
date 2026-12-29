"use client";

import IconLabel from "@/components/ui/IconLabel";
import useBranchLock from "@/hooks/useBranchLock";

import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchExpenseCategories, uploadSupplierInvoice } from "@/app/actions/payables-actions";
import { withLoading } from "@/components/ui/modal/modal";
import { currencyText } from "@/lib/currency";
import { peekCfdi, type SupplierDocKind } from "@/lib/payables/interface";
import { supplierInvoiceHref } from "@/lib/payables/routes";

const MAX_BYTES = 850_000;

/**
 * Subir el XML del proveedor. Se lee solo (proveedor por su RFC, importes, impuestos) y queda en borrador para ligarlo a
 * las órdenes de compra o marcarlo como gasto. Desde Compras llega con las órdenes elegidas.
 */
export default function SupplierInvoiceUpload({
  kind,
  orderIds,
  branches,
  currentBranchId,
}: {
  kind: SupplierDocKind;
  orderIds: string[];
  branches: { id: string; name: string }[];
  currentBranchId: string | null;
}) {
  // Documento de la sucursal actual: no se cambia de sucursal mientras se captura
  useBranchLock(true);
  const router = useRouter();
  const [xml, setXml] = useState("");
  const [fileName, setFileName] = useState("");
  const [mode, setMode] = useState<"orders" | "expense">("orders");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [branchId, setBranchId] = useState(currentBranchId ?? branches[0]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const peek = xml ? peekCfdi(xml) : null;

  useEffect(() => {
    if (kind === "invoice") fetchExpenseCategories().then((res) => setCategories(res.data ?? []));
  }, [kind]);

  const readFile = async (file: File | undefined) => {
    setError("");
    setXml("");
    if (!file) return;
    if (file.size > MAX_BYTES) return setError("El archivo es demasiado grande para ser un CFDI.");
    const text = await file.text();
    const info = peekCfdi(text);
    if (!info.type) return setError("El archivo no parece un CFDI (XML del SAT).");
    if (kind === "invoice" && info.type === "E") return setError("Es una nota de crédito: súbela en Notas de crédito de proveedor.");
    if (kind === "credit_note" && info.type !== "E") return setError("El XML no es una nota de crédito (tipo E).");
    if (info.type === "P") return setError("Es un complemento de pago: súbelo en el pago al proveedor.");
    setXml(text);
    setFileName(file.name);
  };

  const submit = async () => {
    setError("");
    if (!xml) return setError("Elige el XML.");
    if (kind === "invoice" && mode === "expense" && !category.trim()) return setError("Escribe la categoría del gasto.");
    const res = await withLoading(
      uploadSupplierInvoice(kind, {
        xml,
        fileName,
        purchaseOrderIds: kind === "invoice" && mode === "orders" ? orderIds : [],
        expenseCategory: kind === "invoice" && mode === "expense" ? category.trim() : null,
        branchId: branchId || null,
        notes: notes.trim() || null,
      }),
      "Leyendo el XML...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(supplierInvoiceHref(res.data.id, kind));
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <label className="border-base-300 hover:bg-base-200 flex cursor-pointer flex-col items-center gap-2 rounded-box border-2 border-dashed p-6 text-sm">
        <FileUp className="size-8 opacity-60" />
        <span className="font-medium">{fileName || "Elige el XML del proveedor"}</span>
        <span className="text-base-content/60 text-xs">
          Se valida el RFC de la empresa, el proveedor (por su RFC), que no esté repetido y su estatus en el SAT.
        </span>
        <input type="file" accept=".xml,text/xml,application/xml" className="hidden" onChange={(event) => readFile(event.target.files?.[0])} />
      </label>

      {peek && (
        <div className="bg-base-200 rounded-box grid gap-1 p-3 text-sm md:grid-cols-3">
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Emisor</IconLabel></div>
            <div className="font-medium">{peek.issuerName ?? "-"}</div>
            <div className="font-mono text-xs">{peek.issuerRfc}</div>
          </div>
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Tipo</IconLabel></div>
            <div>{peek.type === "E" ? "Nota de crédito (E)" : "Factura (I)"}</div>
          </div>
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Total</IconLabel></div>
            <div className="font-semibold tabular-nums">{peek.total !== null ? currencyText(peek.total, peek.currency ?? "MXN") : "-"}</div>
          </div>
        </div>
      )}

      {kind === "invoice" && (
        <div className="flex flex-col gap-2">
          <div className="join">
            <button type="button" className={`btn btn-sm join-item ${mode === "orders" ? "btn-active" : ""}`} onClick={() => setMode("orders")}>
              De órdenes de compra
            </button>
            <button type="button" className={`btn btn-sm join-item ${mode === "expense" ? "btn-active" : ""}`} onClick={() => setMode("expense")}>
              Gasto (sin orden)
            </button>
          </div>
          {mode === "orders" ? (
            <p className="text-base-content/70 text-sm">
              {orderIds.length
                ? `Factura ${orderIds.length} orden(es) elegida(s) en Compras: se propone lo recibido sin facturar y lo ajustas antes de confirmar.`
                : "Después de subirla eliges las órdenes de compra del proveedor que factura (una o varias)."}
            </p>
          ) : (
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Categoría del gasto *</IconLabel></span>
              <input
                className="input input-sm w-full md:w-80"
                list="expense-categories"
                maxLength={80}
                placeholder="Ej. Luz, Renta, Fletes, Mantenimiento"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              />
              <datalist id="expense-categories">
                {categories.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {kind === "invoice" && !(mode === "orders" && orderIds.length) && branches.length > 1 && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Sucursal</IconLabel></span>
            <select className="select select-sm w-full" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
          <input className="input input-sm w-full" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!xml} onClick={submit}>
          Subir
        </button>
      </div>
    </div>
  );
}
