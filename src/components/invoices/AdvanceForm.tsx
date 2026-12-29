"use client";

import IconLabel from "@/components/ui/IconLabel";
import useBranchLock from "@/hooks/useBranchLock";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchCurrencySettings } from "@/app/actions/currency-actions";
import { createAdvance } from "@/app/actions/invoices-actions";
import { fetchSaleClientOptions } from "@/app/actions/sales-actions";
import { withLoading } from "@/components/ui/modal/modal";
import { currencyText } from "@/lib/currency";
import { invoiceHref } from "@/lib/invoices/routes";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

/**
 * Anticipo: dinero que el cliente pagó antes de facturar la venta. Se emite su CFDI (concepto "Anticipo del bien o
 * servicio") y queda como saldo a favor para aplicarlo después a sus facturas.
 */
export default function AdvanceForm({
  branches,
  currentBranchId,
  initialClientId = "",
  initialAmount = "",
  taxes,
}: {
  branches: { id: string; name: string }[];
  currentBranchId: string | null;
  initialClientId?: string;
  initialAmount?: string;
  taxes: { id: string; name: string; code: string | null; kind: string; active: boolean }[];
}) {
  // Documento de la sucursal actual: no se cambia de sucursal mientras se captura
  useBranchLock(true);
  const router = useRouter();
  const [clients, setClients] = useState<{ id: string; code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState(initialClientId);
  const [branchId, setBranchId] = useState(currentBranchId ?? branches[0]?.id ?? "");
  const [amount, setAmount] = useState(initialAmount);
  const [currency, setCurrency] = useState<"MXN" | "USD">("MXN");
  const [usdEnabled, setUsdEnabled] = useState(false);
  const [paymentForm, setPaymentForm] = useState("03");
  const [paidAt, setPaidAt] = useState(today());
  const [taxId, setTaxId] = useState(() => taxes.find((tax) => tax.code === "iva16")?.id ?? "");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  useEffect(() => {
    fetchCurrencySettings().then((res) => setUsdEnabled(res.data?.enabled ?? false));
  }, []);
  // Clientes por código, nombre o RFC
  useEffect(() => {
    const timer = setTimeout(
      () =>
        fetchSaleClientOptions(search).then((res) => setClients((res.data ?? []).map((client) => ({ id: client.id, code: client.code, name: client.name })))),
      250,
    );
    return () => clearTimeout(timer);
  }, [search]);

  const submit = async () => {
    setError("");
    if (!clientId) return setError("Elige el cliente.");
    if (!(Number(amount) > 0)) return setError("Escribe el importe recibido.");
    const res = await withLoading(
      createAdvance({ clientId, branchId, amount: Number(amount), currency, paymentForm, paidAt, taxIds: taxId ? [taxId] : [], notes: notes.trim() || null }),
      "Guardando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(invoiceHref(res.data.id, "advance"));
  };

  const options = clients.some((client) => client.id === clientId) || !clientId ? clients : [{ id: clientId, code: "", name: "Cliente elegido" }, ...clients];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base-content/70 text-sm">
        El importe va con impuestos (lo que pagó el cliente). Se timbra un CFDI de anticipo y queda como saldo a favor; al facturar la venta se aplica y se
        emite su nota de aplicación (forma 30).
      </p>
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Cliente *</IconLabel></span>
          <input
            className="input input-sm w-full"
            placeholder="Buscar por código, nombre o RFC"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select className="select select-sm w-full" value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Elige</option>
            {options.map((client) => (
              <option key={client.id} value={client.id}>
                {client.code ? `${client.code} · ` : ""}
                {client.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Sucursal *</IconLabel></span>
          <select className="select select-sm w-full" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Fecha en que se recibió *</IconLabel></span>
          <input type="date" className="input input-sm w-full" max={today()} value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Importe recibido (con impuestos) *</IconLabel></span>
          <input
            type="number"
            className="input input-sm w-full text-right"
            min={0}
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        {usdEnabled && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Moneda</IconLabel></span>
            <select className="select select-sm w-full" value={currency} onChange={(event) => setCurrency(event.target.value as "MXN" | "USD")}>
              <option value="MXN">MXN · Pesos</option>
              <option value="USD">USD · Dólares</option>
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Forma de pago *</IconLabel></span>
          <select className="select select-sm w-full" value={paymentForm} onChange={(event) => setPaymentForm(event.target.value)}>
            {PAYMENT_FORMS.filter((item) => item.value !== "99").map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Impuesto</IconLabel></span>
          <select className="select select-sm w-full" value={taxId} onChange={(event) => setTaxId(event.target.value)}>
            <option value="">Sin impuestos</option>
            {taxes
              .filter((tax) => tax.active && tax.kind === "transfer")
              .map((tax) => (
                <option key={tax.id} value={tax.id}>
                  {tax.name}
                </option>
              ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-4">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
          <input className="input input-sm w-full" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {Number(amount) > 0 && <span className="text-base-content/70 text-sm">Anticipo por {currencyText(Number(amount), currency)}</span>}
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Guardar borrador
        </button>
      </div>
    </div>
  );
}
