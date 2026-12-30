import { fetchStageCounts } from "@/app/actions/documents-actions";
import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import {
  fetchSaleNeighbors,
  fetchSaleOrders,
  fetchSalespeopleOptions,
  fetchSaleSettings,
  fetchSaleTaxOptions,
  fetchSaleWarehouseOptions,
  fetchOrderShipments,
  findSaleOrder,
} from "@/app/actions/sales-actions";
import DocumentStatusBar from "@/components/ui/DocumentStatusBar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import RecordPager from "@/components/ui/navigation/RecordPager";
import DocumentGenerator from "@/components/ui/documents/DocumentGenerator";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import LogisticsTrail from "@/components/logistics/LogisticsTrail";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { SALE_STAGE_BADGE, SALE_STAGE_LABELS, SALE_STATUS_LABELS, SALE_STEPS, type SaleOperations } from "@/lib/sales/interface";
import { parseSaleFilters, salePath, SALES_PERMISSION, SALES_REQUIRED_MODULES, type SaleView } from "@/lib/sales/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import InvoiceOrderButtons from "./InvoiceOrderButtons";
import SaleOrderForm from "./SaleOrderForm";
import SalesList from "./SalesList";
import { fetchCurrencySettings } from "@/app/actions/currency-actions";
import { rateText } from "@/lib/currency";
import { fetchInvoices } from "@/app/actions/invoices-actions";
import { INVOICE_STATUS_BADGE, INVOICE_STATUS_LABELS } from "@/lib/invoices/interface";
import { INVOICE_MODULE, INVOICES_PERMISSION, invoiceHref } from "@/lib/invoices/routes";

const Breadcrumbs = ({ view, current, params = {} }: { view: SaleView; current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={listHref(salePath(view), params)}>{view === "orders" ? "Pedidos" : "Cotizaciones"}</Link>
      </li>
      <li>{current}</li>
    </ul>
  </div>
);

/** Página de Cotizaciones o Pedidos de venta: ?id= ficha, ?view_type=form alta, sin nada la lista. */
export default async function SalesPage({ view, searchParams }: { view: SaleView; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, SALES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las ventas." />;
  // Acciones de Usuarios › Permisos: sin ellas no se ven sus botones
  const can: SaleOperations = {
    pdf: access.fields.unitPrice !== "hidden" && access.fields.discount !== "hidden",
    email: canOperate(access, "email", "update") && access.fields.unitPrice !== "hidden" && access.fields.discount !== "hidden",
    createQuotation: canOperate(access, "createQuotation", "create"),
    send: canOperate(access, "send", "update"),
    confirm: canOperate(access, "confirm", "update"),
    revert: canOperate(access, "revert", "update"),
    cancel: canOperate(access, "cancel", "delete"),
    authorizePrice: canOperate(access, "authorizePrice", "update"),
    authorizeDiscount: canOperate(access, "authorizeDiscount", "update"),
    releaseCredit: canOperate(access, "releaseCredit", "update"),
    completeServices: canOperate(access, "completeServices", "update"),
  };
  const { id, page, limit } = parseListParams(params);
  const filters = parseSaleFilters(params, view, currentBranchId, user.id);
  const settingsRes = await fetchSaleSettings();
  const settings = settingsRes.data;

  if (id || params.view_type === "form") {
    const [warehouses, taxes, salespeople, currencySettings] = await Promise.all([
      fetchSaleWarehouseOptions(),
      fetchSaleTaxOptions(),
      fetchSalespeopleOptions(),
      fetchCurrencySettings(),
    ]);
    const options = {
      warehouses: warehouses.data ?? [],
      taxes: taxes.data ?? [],
      salespeople: salespeople.data ?? [],
      defaultPriceList: settings?.defaultPriceList ?? null,
      requirePriceList: settings?.requireClientPriceList ?? false,
      shippingMethods: settings?.shippingMethods ?? [],
      maxDiscount: settings?.maxDiscount ?? 0,
      clientWithholdingsOn: settings?.clientWithholdingsOn ?? "services",
      currency: { enabled: currencySettings.data?.enabled ?? false, allowOverride: currencySettings.data?.allowOverride ?? false },
    };

    if (id) {
      // Facturas del pedido (si la empresa tiene Facturación y el usuario puede verlas)
      const seeInvoices = modules.some((module) => module.key === INVOICE_MODULE) && moduleAccess(user, INVOICES_PERMISSION).read;
      const [res, neighbors, shipments, invoices] = await Promise.all([
        findSaleOrder(id),
        fetchSaleNeighbors(id, filters, parseListOrder(params)),
        fetchOrderShipments(id),
        seeInvoices ? fetchInvoices("invoice", { orderId: id, limit: 50 }) : Promise.resolve(null),
      ]);
      if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
      const order = res.data;
      const pager = neighbors.success ? neighbors.data : null;
      // Facturar desde el pedido: lo entregado sin facturar (las ventas de mostrador van en la global)
      const invoicesAccess = moduleAccess(user, INVOICES_PERMISSION);
      const toInvoice =
        seeInvoices &&
        invoicesAccess.create &&
        !order.noInvoice &&
        !["draft", "sent", "cancelled"].includes(order.status) &&
        (order.lines ?? []).some((line) => line.deliveredQuantity - line.returnedQuantity - line.invoicedQuantity > 0.00001);
      const recordHref = (otherId: string | null) => (otherId ? listHref(salePath(view), params, { id: otherId }) : null);
      return (
        <PendingNavigationRoot>
          <Breadcrumbs view={view} current={order.folio} params={params} />
          <PageTitle title={`${order.status === "draft" || order.status === "sent" ? "Cotización" : "Pedido"} ${order.folio}`}>
            {order.expired && <span className="badge badge-warning badge-soft badge-sm">Vencida</span>}
            {order.currency === "USD" && <span className="badge badge-info badge-soft badge-sm">USD · TC {rateText(order.exchangeRate)}</span>}
            {order.noInvoice && (
              <span className="badge badge-accent badge-soft badge-sm" title="Entra en la factura global">
                Sin factura · mostrador
              </span>
            )}
            {order.warehouseStage && (
              <span className={`badge badge-soft badge-sm ${SALE_STAGE_BADGE[order.warehouseStage]}`}>{SALE_STAGE_LABELS[order.warehouseStage]}</span>
            )}
            {order.backorder && <span className="badge badge-warning badge-soft badge-sm">Backorder</span>}
            <RelationBadges relations={order.relations} />
            {can.pdf && <DocumentGenerator source="sale-order" id={order.id} />}
            <DocumentStatusBar steps={SALE_STEPS} current={order.status} offLabel={SALE_STATUS_LABELS[order.status]} />
            {pager && (
              <RecordPager position={pager.position} total={pager.total} previousHref={recordHref(pager.previousId)} nextHref={recordHref(pager.nextId)} />
            )}
          </PageTitle>
          {(toInvoice || !!invoices?.data?.length) && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              {toInvoice && (
                <InvoiceOrderButtons
                  orderId={order.id}
                  folio={order.folio}
                  canStamp={canOperate(invoicesAccess, "stamp", "update")}
                  askPaymentForm={order.paymentMethod !== "PPD" && (!order.paymentForm || order.paymentForm === "99")}
                />
              )}
              {!!invoices?.data?.length && <span className="text-base-content/70">Facturas:</span>}
              {(invoices?.data ?? []).map((invoice) => (
                <Link key={invoice.id} href={invoiceHref(invoice.id, invoice.kind)} className="flex items-center gap-1">
                  <span className="link font-mono">{invoice.folio ?? "(borrador)"}</span>
                  {invoice.kind === "credit_note" && <span className="text-base-content/60 text-xs">nota de crédito</span>}
                  <span className={`badge badge-soft badge-xs ${INVOICE_STATUS_BADGE[invoice.status]}`}>{INVOICE_STATUS_LABELS[invoice.status]}</span>
                </Link>
              ))}
            </div>
          )}
          <LogisticsTrail kind="order" id={order.id} />
          <PendingSwap skeleton={<FormSkeleton />}>
            <SaleOrderForm
              key={`${order.id}-${order.updatedAt}`}
              order={order}
              {...options}
              canEdit={access.update}
              can={can}
              fieldAccess={access.fields}
              shipments={shipments.data ?? []}
            />
          </PendingSwap>
        </PendingNavigationRoot>
      );
    }

    if (!can.createQuotation) return <StateMessage variant="forbidden" message="No tienes permiso para crear cotizaciones." />;
    // Almacén de ventas de la sucursal actual (si no hay, el primero de la sucursal)
    const branchWarehouses = options.warehouses.filter((item) => item.branchId === currentBranchId);
    const defaultWarehouseId = (branchWarehouses.find((item) => item.salesDefault) ?? branchWarehouses[0])?.id;
    return (
      <>
        <Breadcrumbs view="quotations" current="Nueva" />
        <PageTitle title="Nueva cotización" />
        {!branchWarehouses.some((item) => item.salesDefault) && (
          <div role="note" className="alert alert-soft mb-3 text-sm">
            Tu sucursal no tiene almacén de ventas: márcalo en Inventario › Almacenes para que se proponga solo.
          </div>
        )}
        <ResetOnLeave>
          <SaleOrderForm
            key="new"
            {...options}
            canEdit
            can={can}
            fieldAccess={access.fields}
            defaults={{
              warehouseId: defaultWarehouseId,
              attendedById: user.id,
              validityDays: settings?.quotationValidityDays,
              shippingMethodId: settings?.shippingMethods.find((item) => item.isDefault && item.active)?.id ?? null,
            }}
          />
        </ResetOnLeave>
      </>
    );
  }

  const [res, salespeople, counts] = await Promise.all([
    fetchSaleOrders({ page, limit }, filters, parseListOrder(params)),
    fetchSalespeopleOptions(),
    fetchStageCounts(view === "orders" ? "sale-orders" : "sale-quotations", filters.branchId),
  ]);
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <SalesList
        view={view}
        counts={counts}
        orders={res.data ?? []}
        total={res.total ?? 0}
        page={res.page ?? page}
        limit={res.limit ?? limit}
        branchFilter={branchFilterGroup(branches, currentBranchId)}
        salespeople={salespeople.data ?? []}
        shippingMethods={settings?.shippingMethods ?? []}
        canCreate={can.createQuotation}
      />
    </PendingNavigationRoot>
  );
}
