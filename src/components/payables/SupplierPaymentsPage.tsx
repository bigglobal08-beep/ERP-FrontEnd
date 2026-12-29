import { fetchStageCounts } from "@/app/actions/documents-actions";
import StageTabs from "@/components/ui/documents/StageTabs";
import Link from "next/link";
import { fetchSupplierPayments, findSupplierPayment } from "@/app/actions/payables-actions";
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
import { SUPPLIER_PAYMENT_STATUS_BADGE, SUPPLIER_PAYMENT_STATUS_LABELS, type SupplierPaymentStatus } from "@/lib/payables/interface";
import {
  newSupplierPaymentHref,
  PAYABLES_REQUIRED_MODULES,
  SUPPLIER_PAYMENTS_PATH,
  SUPPLIER_PAYMENTS_PERMISSION,
  supplierInvoiceHref,
  supplierPaymentHref,
} from "@/lib/payables/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import SupplierPaymentForm from "./SupplierPaymentForm";
import SupplierPaymentView from "./SupplierPaymentView";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);
const STATUSES: SupplierPaymentStatus[] = ["scheduled", "authorized", "paid", "cancelled"];

/** Pagos a proveedores: programar → autorizar → pagar. Lista; ?id= la ficha; ?view_type=form programar (o cambiar con &id=). */
export default async function SupplierPaymentsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!PAYABLES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso a Cuentas por pagar. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, SUPPLIER_PAYMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los pagos a proveedores." />;
  const can = {
    schedule: canOperate(access, "schedule", "create"),
    edit: canOperate(access, "schedule", "update"),
    authorize: canOperate(access, "authorize", "update"),
    pay: canOperate(access, "pay", "update"),
    cancel: canOperate(access, "cancel", "update"),
    attachRep: canOperate(access, "attachRep", "update"),
  };
  const { id, page, limit, search } = parseListParams(params);
  const one = (key: string) => allValues(params, key)[0];
  const crumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(SUPPLIER_PAYMENTS_PATH, params, { id: null, view_type: null, supplierId: null, invoiceId: null })}>Pagos a proveedores</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  if (params.view_type === "form" && (can.schedule || can.edit)) {
    const editing = id ? await findSupplierPayment(id) : null;
    if (editing && (!editing.success || !editing.data)) return <StateMessage variant="error" message={editing.message} />;
    return (
      <>
        {crumbs(editing?.data ? editing.data.folio : "Programar")}
        <PageTitle title={editing?.data ? `Cambiar pago ${editing.data.folio}` : "Programar pago a proveedor"} />
        <ResetOnLeave>
          <SupplierPaymentForm
            payment={editing?.data ?? null}
            initialSupplierId={isId(one("supplierId")) ? one("supplierId")! : ""}
            initialInvoiceId={isId(one("invoiceId")) ? one("invoiceId")! : ""}
          />
        </ResetOnLeave>
      </>
    );
  }

  if (id) {
    const res = await findSupplierPayment(id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const payment = res.data;
    return (
      <PendingNavigationRoot>
        {crumbs(payment.folio)}
        <PageTitle title={`Pago ${payment.folio}`}>
          <span className={`badge badge-soft badge-sm ${SUPPLIER_PAYMENT_STATUS_BADGE[payment.status]}`}>{SUPPLIER_PAYMENT_STATUS_LABELS[payment.status]}</span>
          {payment.needsRep && <span className="badge badge-warning badge-soft badge-sm">Falta complemento</span>}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <SupplierPaymentView key={payment.updatedAt} payment={payment} can={can} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  const branchParam = one("branchId");
  const status = one("status") as SupplierPaymentStatus | undefined;
  const countsRequest = fetchStageCounts("supplier-payments", branchParam === "all" ? undefined : branchParam || currentBranchId || undefined);
  const res = await fetchSupplierPayments({
    page,
    limit,
    search,
    branchId: branchParam === "all" ? undefined : branchParam || currentBranchId || undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
    supplierId: isId(one("supplierId")) ? one("supplierId") : undefined,
    invoiceId: isId(one("invoiceId")) ? one("invoiceId") : undefined,
    repMissing: one("rep") === "missing" || undefined,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  const branchFilter = branchFilterGroup(branches, currentBranchId);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    { key: "status", label: "Estado", options: STATUSES.map((value) => ({ value, label: SUPPLIER_PAYMENT_STATUS_LABELS[value] })) },
    { key: "rep", label: "Complemento", options: [{ value: "missing", label: "Pagados sin complemento" }] },
  ];
  const payments = res.data ?? [];
  return (
    <PendingNavigationRoot>
      <ListLayout>
        <PageTitle title="Pagos a proveedores" />
        <StageTabs list="supplier-payments" counts={await countsRequest} />
        <ListToolbar
          createLabel="Programar pago"
          createHref={can.schedule ? newSupplierPaymentHref() : undefined}
          filterGroups={filterGroups}
          searchPlaceholder="Buscar por folio, proveedor, factura o referencia..."
        />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={7} />}>
            {!payments.length ? (
              <StateMessage message="Sin pagos a proveedores." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Folio</th>
                      <th>Proveedor</th>
                      <th>Programado</th>
                      <th>Pagado</th>
                      <th>Facturas</th>
                      <th className="text-right">Importe</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id} className={`hover:bg-base-200 ${payment.status === "cancelled" ? "opacity-60" : ""}`}>
                        <td>
                          <Link href={supplierPaymentHref(payment.id)} className="link link-hover font-mono text-sm">
                            {payment.folio}
                          </Link>
                        </td>
                        <td className="font-medium">{payment.supplier.name}</td>
                        <td className="whitespace-nowrap">{payment.scheduledDate}</td>
                        <td className="whitespace-nowrap">{payment.paidDate ?? "-"}</td>
                        <td className="font-mono text-xs">
                          {payment.applications.map((item) => (
                            <Link key={item.invoiceId} href={supplierInvoiceHref(item.invoiceId)} className="link link-hover mr-2">
                              {item.folio}
                            </Link>
                          ))}
                        </td>
                        <td className="text-right tabular-nums">{currencyText(payment.amount, payment.currency)}</td>
                        <td>
                          <span className={`badge badge-soft badge-xs ${SUPPLIER_PAYMENT_STATUS_BADGE[payment.status]}`}>
                            {SUPPLIER_PAYMENT_STATUS_LABELS[payment.status]}
                          </span>
                          {payment.needsRep && <span className="badge badge-warning badge-soft badge-xs ml-1">Sin complemento</span>}
                        </td>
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
