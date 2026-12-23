"use client";

import RelationBadges from "@/components/ui/documents/RelationBadges";
import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import { FileSpreadsheet, Store } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SortableHeader from "@/components/ui/list/SortableHeader";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { INVOICE_PAYMENT_LABELS, INVOICE_STATUS_BADGE, INVOICE_STATUS_LABELS, type IInvoice, type InvoiceKind } from "@/lib/invoices/interface";
import { currencyText } from "@/lib/currency";
import { INVOICES_DOWNLOAD_PATH, invoiceHref, newAdvanceHref, newGlobalInvoiceHref, newInvoiceHref } from "@/lib/invoices/routes";
import type { FilterGroup } from "@/lib/listSearch";

/** Facturas: folio, cliente, pedidos, fecha, vencimiento, total, saldo y estado; filtros y exportación. */
export default function InvoicesList({
  kind,
  invoices,
  total,
  counts,
  page,
  limit,
  canCreate,
  globalEnabled = false,
  branchFilter,
}: {
  kind: InvoiceKind;
  invoices: IInvoice[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  canCreate: boolean;
  /** Factura global activa en Configuración: botón "Factura global" y filtro por tipo. */
  globalEnabled?: boolean;
  branchFilter: FilterGroup | null;
}) {
  const searchParams = useSearchParams();
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "status",
      label: "Estado",
      options: [
        { value: "draft", label: "Borradores" },
        { value: "confirmed", label: "Confirmadas (por timbrar)" },
        { value: "stamped", label: "Timbradas" },
        { value: "cancelling", label: "En cancelación" },
        { value: "cancelled", label: "Canceladas" },
      ],
    },
    {
      key: "payment",
      label: "Cobro",
      options: [
        { value: "pending", label: "Por cobrar" },
        { value: "partial", label: "Cobro parcial" },
        { value: "paid", label: "Cobradas" },
        { value: "overdue", label: "Vencidas" },
      ],
    },
    ...(globalEnabled && kind === "invoice"
      ? [
          {
            key: "type",
            label: "Tipo",
            options: [
              { value: "global", label: "Globales (público en general)" },
              { value: "nominal", label: "Nominativas" },
            ],
          },
        ]
      : []),
    {
      key: "period",
      label: "Periodo",
      options: [
        { value: "month", label: "Este mes" },
        { value: "year", label: "Este año" },
      ],
    },
  ];
  const isNotes = kind !== "invoice";
  const isAdvance = kind === "advance";
  const exportHref = `${INVOICES_DOWNLOAD_PATH}?kind=export&doc=${kind}&${searchParams.toString()}`;

  return (
    <ListLayout>
      <PageTitle title={isAdvance ? "Anticipos de cliente" : isNotes ? "Notas de crédito de cliente" : "Facturas de cliente"} />
      <StageTabs list={isAdvance ? "customer-advances" : isNotes ? "customer-credit-notes" : "customer-invoices"} counts={counts} />
      <ListToolbar
        createLabel={isAdvance ? "Nuevo anticipo" : "Nueva factura"}
        createHref={canCreate ? (isAdvance ? newAdvanceHref() : !isNotes ? newInvoiceHref : undefined) : undefined}
        filterGroups={filterGroups}
        searchPlaceholder="Buscar por folio, cliente, RFC, pedido, UUID o producto..."
        actions={
          <>
            {canCreate && globalEnabled && !isNotes && (
              <Link href={newGlobalInvoiceHref} className="btn btn-ghost btn-sm" title="Factura global de las ventas de mostrador del periodo">
                <Store className="size-4" />
                Factura global
              </Link>
            )}
            <a href={exportHref} className="btn btn-ghost btn-sm" title="Exportar a Excel">
              <FileSpreadsheet className="size-4" />
              Exportar
            </a>
          </>
        }
      />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={9} />}>
          {!invoices.length ? (
            <StateMessage message={isAdvance ? "Sin anticipos." : isNotes ? "Sin notas de crédito." : "Sin facturas."} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <SortableHeader field="folio" label="Folio" />
                    <SortableHeader field="client" label="Cliente" />
                    <th>Pedidos</th>
                    <SortableHeader field="date" label="Fecha" />
                    <SortableHeader field="dueDate" label="Vence" />
                    <SortableHeader field="total" label="Total" className="text-right" />
                    <SortableHeader field="balance" label="Saldo" className="text-right" />
                    <SortableHeader field="status" label="Estado" />
                    <th>Cobro</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-base-200">
                      <td className="whitespace-nowrap">
                        <Link href={invoiceHref(invoice.id, invoice.kind)} className="link link-hover font-mono text-sm">
                          {invoice.folio ?? "(borrador)"}
                        </Link>
                        {invoice.kind === "credit_note" && (
                          <span className="badge badge-secondary badge-soft badge-xs ml-2" title={`De la factura ${invoice.related?.folio ?? ""}`}>
                            NC {invoice.related?.folio}
                          </span>
                        )}
                        {invoice.global && (
                          <span className="badge badge-accent badge-soft badge-xs ml-2" title={`Del ${invoice.global.from} al ${invoice.global.to}`}>
                            Global
                          </span>
                        )}
                        {invoice.stamp?.provider === "simulated" && <span className="badge badge-warning badge-soft badge-xs ml-2">Simulado</span>}
                      </td>
                      <td>
                        <div className="font-medium">{invoice.client.name}</div>
                        <div className="text-base-content/60 font-mono text-xs">{invoice.client.rfc}</div>
                      </td>
                      <td className="font-mono text-xs">
                        {invoice.orders.length > 4
                          ? `${invoice.orders
                              .slice(0, 3)
                              .map((order) => order.folio)
                              .join(", ")} y ${invoice.orders.length - 3} más`
                          : invoice.orders.map((order) => order.folio).join(", ")}
                      </td>
                      <td className="whitespace-nowrap">{invoice.date}</td>
                      <td className={`whitespace-nowrap ${invoice.overdue ? "text-error font-medium" : ""}`}>
                        {invoice.status === "stamped" ? invoice.dueDate : "-"}
                      </td>
                      <td className="text-right tabular-nums">{currencyText(invoice.total, invoice.currency)}</td>
                      <td className="text-right tabular-nums">
                        {invoice.status === "stamped" && invoice.kind === "invoice"
                          ? currencyText(invoice.balance, invoice.currency)
                          : invoice.kind === "advance" && invoice.status === "stamped"
                            ? `${currencyText(invoice.advance?.available ?? 0, invoice.currency)} por aplicar`
                            : "-"}
                      </td>
                      <td>
                        <span className={`badge badge-soft badge-sm ${INVOICE_STATUS_BADGE[invoice.status]}`}>{INVOICE_STATUS_LABELS[invoice.status]}</span>
                        <span className="ml-1">
                          <RelationBadges relations={invoice.relations} />
                        </span>
                      </td>
                      <td className="text-sm">
                        {invoice.status === "stamped" && invoice.kind === "invoice" ? (
                          invoice.overdue ? (
                            <span className="text-error">Vencida</span>
                          ) : (
                            INVOICE_PAYMENT_LABELS[invoice.paymentStatus]
                          )
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
