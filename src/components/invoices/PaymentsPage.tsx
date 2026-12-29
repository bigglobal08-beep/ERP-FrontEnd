import { fetchStageCounts } from "@/app/actions/documents-actions";
import StageTabs from "@/components/ui/documents/StageTabs";
import Link from "next/link";
import { fetchPayments, findPayment } from "@/app/actions/invoices-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SortableHeader from "@/components/ui/list/SortableHeader";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton, TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { moneyText, PAYMENT_STATUS_LABELS, REP_STATUS_BADGE, REP_STATUS_LABELS } from "@/lib/invoices/interface";
import { INVOICES_REQUIRED_MODULES, invoiceHref, newPaymentHref, paymentHref, PAYMENTS_PATH, PAYMENTS_PERMISSION } from "@/lib/invoices/routes";
import { allValues, listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import PaymentForm from "./PaymentForm";
import PaymentView from "./PaymentView";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);
const dateTime = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(value));

/** Pagos: lista con filtros; ?id= la ficha (complemento de pago, cancelar); ?view_type=form el registro. */
export default async function PaymentsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!INVOICES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Facturación. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, PAYMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los pagos." />;
  const can = {
    register: canOperate(access, "register", "create"),
    stampRep: canOperate(access, "stampRep", "update"),
    cancel: canOperate(access, "cancel", "update"),
    email: canOperate(access, "email", "update"),
  };
  const { id, page, limit, search } = parseListParams(params);
  const one = (key: string) => allValues(params, key)[0];
  const crumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(PAYMENTS_PATH, params, { id: null, view_type: null, clientId: null, invoiceId: null })}>Pagos de cliente</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  if (id) {
    const res = await findPayment(id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const payment = res.data;
    return (
      <PendingNavigationRoot>
        {crumbs(payment.folio)}
        <PageTitle title={`Pago ${payment.folio}`}>
          <span className={`badge badge-soft badge-sm ${payment.status === "applied" ? "badge-success" : "badge-error"}`}>
            {PAYMENT_STATUS_LABELS[payment.status]}
          </span>
          {payment.repStatus !== "none" && (
            <span className={`badge badge-soft badge-sm ${REP_STATUS_BADGE[payment.repStatus]}`}>Complemento: {REP_STATUS_LABELS[payment.repStatus]}</span>
          )}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <PaymentView key={payment.updatedAt} payment={payment} can={can} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (params.view_type === "form" && can.register) {
    return (
      <>
        {crumbs("Nuevo")}
        <PageTitle title="Registrar pago" />
        <ResetOnLeave>
          <PaymentForm initialClientId={isId(one("clientId")) ? one("clientId")! : ""} initialInvoiceId={isId(one("invoiceId")) ? one("invoiceId")! : ""} />
        </ResetOnLeave>
      </>
    );
  }

  const branchParam = one("branchId");
  const rep = one("rep");
  const countsRequest = fetchStageCounts("customer-payments", branchParam === "all" ? undefined : branchParam || currentBranchId || undefined);
  const res = await fetchPayments({
    page,
    limit,
    search,
    branchId: branchParam === "all" ? undefined : branchParam || currentBranchId || undefined,
    status: one("status") === "applied" || one("status") === "cancelled" ? one("status") : undefined,
    repStatus: rep === "pending" || rep === "stamped" ? rep : undefined,
    clientId: isId(one("clientId")) ? one("clientId") : undefined,
    invoiceId: isId(one("invoiceId")) ? one("invoiceId") : undefined,
    sort: parseListOrder(params),
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  const branchFilter = branchFilterGroup(branches, currentBranchId);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    {
      key: "status",
      label: "Estado",
      options: [
        { value: "applied", label: "Aplicados" },
        { value: "cancelled", label: "Cancelados" },
      ],
    },
    {
      key: "rep",
      label: "Complemento",
      options: [
        { value: "pending", label: "Por timbrar" },
        { value: "stamped", label: "Timbrados" },
      ],
    },
  ];
  const payments = res.data ?? [];
  return (
    <PendingNavigationRoot>
      <ListLayout>
        <PageTitle title="Pagos de cliente" />
        <StageTabs list="customer-payments" counts={await countsRequest} />
        <ListToolbar
          createLabel="Registrar pago"
          createHref={can.register ? newPaymentHref() : undefined}
          filterGroups={filterGroups}
          searchPlaceholder="Buscar por folio, cliente, RFC, factura, referencia o UUID..."
        />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={7} />}>
            {!payments.length ? (
              <StateMessage message="Sin pagos." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <SortableHeader field="folio" label="Folio" />
                      <SortableHeader field="client" label="Cliente" />
                      <SortableHeader field="paidAt" label="Fecha de pago" />
                      <th>Facturas</th>
                      <th>Forma</th>
                      <SortableHeader field="amount" label="Importe" className="text-right" />
                      <th>Complemento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id} className={`hover:bg-base-200 ${payment.status === "cancelled" ? "opacity-60" : ""}`}>
                        <td className="whitespace-nowrap">
                          <Link href={paymentHref(payment.id)} className="link link-hover font-mono text-sm">
                            {payment.folio}
                          </Link>
                          {payment.status === "cancelled" && <span className="badge badge-error badge-soft badge-xs ml-2">Cancelado</span>}
                        </td>
                        <td className="font-medium">{payment.client.name}</td>
                        <td className="whitespace-nowrap">{dateTime(payment.paidAt)}</td>
                        <td className="font-mono text-xs">
                          {payment.applications.map((item) => (
                            <Link key={item.invoiceId} href={invoiceHref(item.invoiceId)} className="link link-hover mr-2">
                              {item.folio}
                            </Link>
                          ))}
                        </td>
                        <td>{payment.paymentForm}</td>
                        <td className="text-right tabular-nums">{moneyText(payment.amount)}</td>
                        <td>
                          {payment.repStatus === "none" ? (
                            <span className="text-base-content/50 text-xs">No lleva</span>
                          ) : (
                            <span className={`badge badge-soft badge-xs ${REP_STATUS_BADGE[payment.repStatus]}`}>{REP_STATUS_LABELS[payment.repStatus]}</span>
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
        <Pagination page={res.page ?? page} limit={res.limit ?? limit} total={res.total ?? 0} />
      </ListLayout>
    </PendingNavigationRoot>
  );
}
