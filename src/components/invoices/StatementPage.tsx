"use client";

import { FileText, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchReceivables, fetchStatement, sendStatement } from "@/app/actions/invoices-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import PageTitle from "@/components/ui/PageTitle";
import DocumentWhatsappButton from "@/components/whatsapp/DocumentWhatsappDialog";
import { currencyText } from "@/lib/currency";
import type { IClientStatement } from "@/lib/invoices/interface";
import { INVOICES_DOWNLOAD_PATH, RECEIVABLES_PATH, STATEMENTS_PATH } from "@/lib/invoices/routes";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const TYPE_LABELS = { invoice: "Factura", credit_note: "Nota de crédito", payment: "Pago" } as const;

/** Mandar el estado de cuenta en PDF a los correos del cliente (o los que se escriban). */
function SendDialog({ clientId, period, onClose }: { clientId: string; period: { from: string; to: string }; onClose: () => void }) {
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submit = async () => {
    const list = to
      .split(/[,;\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!list.length) return setError("Escribe al menos un correo.");
    const res = await withLoading(sendStatement(clientId, period, { to: list, cc: [], message: message.trim() || null }), "Enviando...");
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
  };
  return (
    <FormDialog title="Mandar estado de cuenta" onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="font-medium">Para *</span>
          <input className="input input-sm w-full" value={to} onChange={(event) => setTo(event.target.value)} placeholder="cobranza@cliente.com" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Mensaje</span>
          <textarea className="textarea textarea-sm w-full" rows={3} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Enviar
        </button>
      </div>
    </FormDialog>
  );
}

/**
 * Estado de cuenta del cliente: periodo, por moneda el saldo inicial, los movimientos con su saldo y el saldo final;
 * facturas por pagar con antigüedad y saldo a favor (anticipos). PDF y envío por correo.
 */
export default function StatementPage({ initialClientId }: { initialClientId: string }) {
  const router = useRouter();
  const [clients, setClients] = useState<{ id: string; code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState(initialClientId);
  const [from, setFrom] = useState(`${today().slice(0, 8)}01`);
  const [to, setTo] = useState(today());
  const [statement, setStatement] = useState<IClientStatement | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetchReceivables({}).then((res) => setClients((res.data?.rows ?? []).map((row) => ({ id: row.clientId, code: row.code, name: row.name }))));
  }, []);
  useEffect(() => {
    if (!clientId || from > to) return;
    let active = true;
    fetchStatement(clientId, from, to).then((res) => {
      if (!active) return;
      setStatement(res.data ?? null);
      setError(res.success ? "" : res.message);
    });
    return () => {
      active = false;
    };
  }, [clientId, from, to]);

  const choose = (id: string) => {
    setClientId(id);
    setStatement(null);
    router.replace(`${STATEMENTS_PATH}?clientId=${encodeURIComponent(id)}`);
  };
  const pdfHref = `${INVOICES_DOWNLOAD_PATH}?kind=statement&id=${clientId}&from=${from}&to=${to}`;
  const options =
    clients.some((client) => client.id === clientId) || !clientId
      ? clients
      : [{ id: clientId, code: "", name: statement?.client.name ?? "Cliente" }, ...clients];

  return (
    <div className="flex flex-col gap-4">
      <div className="breadcrumbs text-sm">
        <ul>
          <li>
            <Link href={RECEIVABLES_PATH}>Cuentas por cobrar</Link>
          </li>
          <li>Estado de cuenta</li>
        </ul>
      </div>
      <PageTitle title={statement ? `Estado de cuenta · ${statement.client.name}` : "Estado de cuenta"} />
      {sending && <SendDialog clientId={clientId} period={{ from, to }} onClose={() => setSending(false)} />}
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="font-medium">Cliente</span>
          <select className="select select-sm w-72" value={clientId} onChange={(event) => choose(event.target.value)}>
            <option value="">Elige (clientes con saldo)</option>
            {options.map((client) => (
              <option key={client.id} value={client.id}>
                {client.code ? `${client.code} · ` : ""}
                {client.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Desde</span>
          <input type="date" className="input input-sm" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Hasta</span>
          <input type="date" className="input input-sm" max={today()} value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <div className="flex-1" />
        {statement && (
          <>
            <a href={pdfHref} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
              <FileText className="size-4" />
              PDF
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSending(true)}>
              <Mail className="size-4" />
              Correo
            </button>
            <DocumentWhatsappButton target={{ kind: "statement", id: clientId, from, to }} title="Mandar estado de cuenta por WhatsApp" />
          </>
        )}
      </div>
      {error && <p className="text-error text-sm">{error}</p>}
      {clientId && !statement && !error && <p className="text-base-content/60 text-sm">Cargando...</p>}
      {statement && (
        <>
          {!statement.sections.length && <p className="text-base-content/60 text-sm">El cliente no tiene movimientos.</p>}
          {statement.sections.map((section) => (
            <section key={section.currency} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-semibold">Movimientos en {section.currency}</h2>
                <span className="text-sm">
                  Saldo inicial <span className="font-semibold tabular-nums">{currencyText(section.opening, section.currency)}</span>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Tipo</th>
                      <th>Folio</th>
                      <th>Referencia</th>
                      <th className="text-right">Cargo</th>
                      <th className="text-right">Abono</th>
                      <th className="text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!section.movements.length && (
                      <tr>
                        <td colSpan={7} className="text-base-content/60">
                          Sin movimientos en el periodo
                        </td>
                      </tr>
                    )}
                    {section.movements.map((item, index) => (
                      <tr key={`${item.folio}-${index}`}>
                        <td className="whitespace-nowrap">{item.date}</td>
                        <td>{TYPE_LABELS[item.type]}</td>
                        <td className="font-mono text-xs">{item.folio}</td>
                        <td className="text-xs">{item.reference}</td>
                        <td className="text-right tabular-nums">{item.charge ? currencyText(item.charge, section.currency) : ""}</td>
                        <td className="text-right tabular-nums">{item.credit ? currencyText(item.credit, section.currency) : ""}</td>
                        <td className="text-right font-medium tabular-nums">{currencyText(item.balance, section.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-semibold">
                      <td colSpan={4} className="text-right">
                        Saldo final
                      </td>
                      <td className="text-right tabular-nums">{currencyText(section.charges, section.currency)}</td>
                      <td className="text-right tabular-nums">{currencyText(section.credits, section.currency)}</td>
                      <td className="text-right tabular-nums">{currencyText(section.closing, section.currency)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          ))}
          {statement.openInvoices.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="font-semibold">Facturas por pagar</h2>
              <div className="flex flex-wrap gap-4 text-sm">
                {statement.aging.map((row) => (
                  <span key={row.currency} className="text-base-content/70">
                    {row.currency}: al corriente {currencyText(row.current, row.currency)} · 1-30 {currencyText(row.d30, row.currency)} · 31-60{" "}
                    {currencyText(row.d60, row.currency)} · 61-90 {currencyText(row.d90, row.currency)} · +90 {currencyText(row.d90plus, row.currency)}
                  </span>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Folio</th>
                      <th>Fecha</th>
                      <th>Vence</th>
                      <th className="text-right">Días vencida</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.openInvoices.map((item) => (
                      <tr key={item.id}>
                        <td className="font-mono text-xs">{item.folio}</td>
                        <td>{item.date}</td>
                        <td className={item.daysLate ? "text-error" : ""}>{item.dueDate}</td>
                        <td className="text-right tabular-nums">{item.daysLate || "-"}</td>
                        <td className="text-right tabular-nums">{currencyText(item.total, item.currency)}</td>
                        <td className="text-right font-medium tabular-nums">{currencyText(item.balance, item.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {statement.advances.length > 0 && (
            <section className="flex flex-col gap-1 text-sm">
              <h2 className="font-semibold">Saldo a favor (anticipos por aplicar)</h2>
              {statement.advances.map((item) => (
                <div key={item.folio}>
                  <span className="font-mono">{item.folio}</span> · {item.date} · {currencyText(item.available, item.currency)} de{" "}
                  {currencyText(item.total, item.currency)}
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
