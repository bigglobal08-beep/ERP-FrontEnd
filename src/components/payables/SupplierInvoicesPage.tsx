import RelationBadges from "@/components/ui/documents/RelationBadges";
import { fetchStageCounts } from "@/app/actions/documents-actions";
import StageTabs from "@/components/ui/documents/StageTabs";
import Link from "next/link";
import { fetchSupplierInvoices, findSupplierInvoice } from "@/app/actions/payables-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton, TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { currencyText } from "@/lib/currency";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { allValues, listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import {
  SUPPLIER_BALANCE_BADGE,
  SUPPLIER_BALANCE_LABELS,
  SUPPLIER_INVOICE_STATUS_BADGE,
  SUPPLIER_INVOICE_STATUS_LABELS,
  type SupplierDocKind,
} from "@/lib/payables/interface";
import {
  PAYABLES_REQUIRED_MODULES,
  SUPPLIER_CREDIT_NOTES_PERMISSION,
  SUPPLIER_INVOICES_PERMISSION,
  SUPPLIER_PAYMENTS_PERMISSION,
  supplierDocsPath,
  supplierInvoiceHref,
  uploadSupplierInvoiceHref,
} from "@/lib/payables/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import SupplierInvoiceUpload from "./SupplierInvoiceUpload";
import SupplierInvoiceView from "./SupplierInvoiceView";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);
const TEXTS: Record<SupplierDocKind, { title: string; one: string; empty: string; upload: string }> = {
  invoice: { title: "Facturas de proveedor", one: "Factura", empty: "Sin facturas de proveedor.", upload: "Subir XML" },
  credit_note: { title: "Notas de crédito de proveedor", one: "Nota de crédito", empty: "Sin notas de crédito de proveedor.", upload: "Subir XML" },
};

/** Facturas (o notas de crédito) de proveedor: lista; ?id= la ficha; ?view_type=form subir el XML. */
export default async function SupplierInvoicesPage({ kind, searchParams }: { kind: SupplierDocKind; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!PAYABLES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso a Cuentas por pagar. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const text = TEXTS[kind];
  const access = moduleAccess(user, kind === "credit_note" ? SUPPLIER_CREDIT_NOTES_PERMISSION : SUPPLIER_INVOICES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message={`No tienes permiso para ver ${text.title.toLowerCase()}.`} />;
  const payments = moduleAccess(user, SUPPLIER_PAYMENTS_PERMISSION);
  const can = {
    create: !!access.create,
    update: !!access.update,
    delete: !!access.delete,
    register: canOperate(access, "register", "update"),
    registerDifference: canOperate(access, "registerDifference", "update"),
    cancel: canOperate(access, "cancel", "update"),
    schedule: canOperate(payments, "schedule", "create"),
    uploadCreditNote: !!moduleAccess(user, SUPPLIER_CREDIT_NOTES_PERMISSION).create,
  };
  const path = supplierDocsPath(kind);
  const { id, page, limit, search } = parseListParams(params);
  const one = (key: string) => allValues(params, key)[0];
  const crumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(path, params, { id: null, view_type: null, orderIds: null })}>{text.title}</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  if (id) {
    const res = await findSupplierInvoice(kind, id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const doc = res.data;
    return (
      <PendingNavigationRoot>
        {crumbs(doc.folio ?? "Borrador")}
        <PageTitle title={`${text.one} ${doc.folio ?? [doc.cfdiSeries, doc.cfdiFolio].filter(Boolean).join("-") ?? ""}`}>
          <span className={`badge badge-soft badge-sm ${SUPPLIER_INVOICE_STATUS_BADGE[doc.status]}`}>{SUPPLIER_INVOICE_STATUS_LABELS[doc.status]}</span>
          {doc.kind === "invoice" && doc.status === "registered" && (
            <span className={`badge badge-soft badge-sm ${SUPPLIER_BALANCE_BADGE[doc.paymentStatus]}`}>{SUPPLIER_BALANCE_LABELS[doc.paymentStatus]}</span>
          )}
          {doc.overdue && <span className="badge badge-error badge-soft badge-sm">Vencida</span>}
          <RelationBadges relations={doc.relations} />
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <SupplierInvoiceView key={doc.updatedAt} doc={doc} can={can} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (params.view_type === "form" && can.create) {
    const orderIds = (one("orderIds") ?? "").split(",").filter((value) => isId(value));
    return (
      <>
        {crumbs("Subir XML")}
        <PageTitle title={`Subir ${text.one.toLowerCase()} de proveedor`} />
        <ResetOnLeave>
          <SupplierInvoiceUpload kind={kind} orderIds={orderIds} branches={branches} currentBranchId={currentBranchId ?? null} />
        </ResetOnLeave>
      </>
    );
  }

  const branchParam = one("branchId");
  const status = one("status");
  const payment = one("payment");
  const type = one("type");
  const stageList = kind === "credit_note" ? "supplier-credit-notes" : "supplier-invoices";
  const countsRequest = fetchStageCounts(stageList, branchParam === "all" ? undefined : branchParam || currentBranchId || undefined);
  const res = await fetchSupplierInvoices(kind, {
    page,
    limit,
    search,
    branchId: branchParam === "all" ? undefined : branchParam || currentBranchId || undefined,
    status: status === "draft" || status === "registered" || status === "cancelled" ? status : undefined,
    paymentStatus: payment === "pending" || payment === "partial" || payment === "paid" ? payment : undefined,
    overdue: payment === "overdue" || undefined,
    supplierId: isId(one("supplierId")) ? one("supplierId") : undefined,
    purchaseOrderId: isId(one("purchaseOrderId")) ? one("purchaseOrderId") : undefined,
    relatedId: isId(one("relatedId")) ? one("relatedId") : undefined,
    expense: type === "expense" ? true : type === "purchase" ? false : undefined,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  const branchFilter = branchFilterGroup(branches, currentBranchId);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "status",
      label: "Estado",
      options: [
        { value: "draft", label: "Borradores" },
        { value: "registered", label: "Confirmadas" },
        { value: "cancelled", label: "Canceladas" },
      ],
    },
    ...(kind === "invoice"
      ? [
          {
            key: "payment",
            label: "Pago",
            options: [
              { value: "pending", label: "Por pagar" },
              { value: "partial", label: "Pago parcial" },
              { value: "paid", label: "Pagadas" },
              { value: "overdue", label: "Vencidas" },
            ],
          },
          {
            key: "type",
            label: "Tipo",
            options: [
              { value: "purchase", label: "De órdenes de compra" },
              { value: "expense", label: "Gastos" },
            ],
          },
        ]
      : []),
  ];
  const docs = res.data ?? [];
  return (
    <PendingNavigationRoot>
      <ListLayout>
        <PageTitle title={text.title} />
        <StageTabs list={stageList} counts={await countsRequest} />
        <ListToolbar
          createLabel={text.upload}
          createHref={can.create ? uploadSupplierInvoiceHref(kind) : undefined}
          filterGroups={filterGroups}
          searchPlaceholder="Buscar por folio, proveedor, RFC, UUID, orden o categoría..."
        />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={8} />}>
            {!docs.length ? (
              <StateMessage message={text.empty} />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Folio</th>
                      <th>Proveedor</th>
                      <th>Folio del proveedor</th>
                      <th>Fecha</th>
                      <th>{kind === "invoice" ? "Órdenes / gasto" : "Factura"}</th>
                      {kind === "invoice" && <th>Vence</th>}
                      <th className="text-right">Total</th>
                      {kind === "invoice" && <th className="text-right">Saldo</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {docs.map((doc) => (
                      <tr key={doc.id} className={`hover:bg-base-200 ${doc.status === "cancelled" ? "opacity-60" : ""}`}>
                        <td className="whitespace-nowrap">
                          <Link href={supplierInvoiceHref(doc.id, kind)} className="link link-hover font-mono text-sm">
                            {doc.folio ?? "Borrador"}
                          </Link>
                          {doc.status !== "registered" && (
                            <span className={`badge badge-soft badge-xs ml-2 ${SUPPLIER_INVOICE_STATUS_BADGE[doc.status]}`}>
                              {SUPPLIER_INVOICE_STATUS_LABELS[doc.status]}
                            </span>
                          )}
                          <span className="ml-2">
                            <RelationBadges relations={doc.relations} size="xs" />
                          </span>
                        </td>
                        <td>
                          <div className="font-medium">{doc.supplier.name}</div>
                          <div className="text-base-content/60 text-xs">{doc.supplier.rfc}</div>
                        </td>
                        <td className="font-mono text-xs">
                          {[doc.cfdiSeries, doc.cfdiFolio].filter(Boolean).join("-") || doc.uuid?.slice(0, 8) || "-"}
                          {!doc.hasXml && <span className="badge badge-warning badge-soft badge-xs ml-1">Sin XML</span>}
                        </td>
                        <td className="whitespace-nowrap">{doc.date}</td>
                        <td className="text-xs">
                          {kind === "invoice" ? (
                            doc.expenseCategory ? (
                              <span className="badge badge-ghost badge-xs">{doc.expenseCategory}</span>
                            ) : (
                              doc.purchaseOrders.map((order) => order.folio).join(", ") || <span className="text-warning">Sin asignar</span>
                            )
                          ) : (
                            doc.related?.folio
                          )}
                        </td>
                        {kind === "invoice" && <td className={`whitespace-nowrap ${doc.overdue ? "text-error font-medium" : ""}`}>{doc.dueDate}</td>}
                        <td className="text-right tabular-nums">{currencyText(doc.total, doc.currency)}</td>
                        {kind === "invoice" && (
                          <td className="text-right tabular-nums">
                            {doc.status === "registered" ? (
                              doc.balance > 0.005 ? (
                                currencyText(doc.balance, doc.currency)
                              ) : (
                                <span className="badge badge-success badge-soft badge-xs">Pagada</span>
                              )
                            ) : (
                              "-"
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </PendingSwap>
        </ListBody>
        <Pagination page={res.page ?? page} limit={res.limit ?? limit} total={res.total ?? 0} />
      </ListLayout>
    </PendingNavigationRoot>
  );
}
