import Link from "next/link";
import { fetchPayables } from "@/app/actions/payables-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { moneyText } from "@/lib/invoices/interface";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { allValues, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import { newSupplierPaymentHref, PAYABLES_REQUIRED_MODULES, SUPPLIER_INVOICES_PATH, SUPPLIER_PAYMENTS_PERMISSION } from "@/lib/payables/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const cell = (value: number, strong = false) => (
  <td className={`text-right tabular-nums ${value ? (strong ? "text-error font-medium" : "") : "text-base-content/30"}`}>{value ? moneyText(value) : "-"}</td>
);

/** Cuentas por pagar: saldo por proveedor (en pesos; los dólares a su tipo de cambio) con su antigüedad y lo ya programado. */
export default async function PayablesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!PAYABLES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso a Cuentas por pagar. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, SUPPLIER_PAYMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las cuentas por pagar." />;
  const canSchedule = canOperate(access, "schedule", "create");
  const { search } = parseListParams(params);
  const branchParam = allValues(params, "branchId")[0];
  const res = await fetchPayables({
    search,
    branchId: branchParam === "all" ? undefined : branchParam || currentBranchId || undefined,
    overdue: allValues(params, "state")[0] === "overdue" || undefined,
  });
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const { rows, totals } = res.data;
  const branchFilter = branchFilterGroup(branches, currentBranchId);
  const filterGroups: FilterGroup[] = [
    ...(branchFilter ? [branchFilter] : []),
    { key: "state", label: "Saldo", options: [{ value: "overdue", label: "Con vencido" }] },
  ];

  return (
    <PendingNavigationRoot>
      <ListLayout>
        <PageTitle title="Cuentas por pagar" />
        <div className="stats stats-horizontal bg-base-200 mb-3 overflow-x-auto">
          <div className="stat py-2">
            <div className="stat-title">Por pagar</div>
            <div className="stat-value text-xl">{moneyText(totals.balance)}</div>
            {totals.balanceUsd > 0 && <div className="stat-desc">incluye {moneyText(totals.balanceUsd)} USD</div>}
          </div>
          <div className="stat py-2">
            <div className="stat-title">Al corriente</div>
            <div className="stat-value text-xl">{moneyText(totals.current)}</div>
          </div>
          <div className="stat py-2">
            <div className="stat-title">Vencido</div>
            <div className="stat-value text-error text-xl">{moneyText(totals.overdue)}</div>
          </div>
          <div className="stat py-2">
            <div className="stat-title">Programado</div>
            <div className="stat-value text-info text-xl">{moneyText(totals.scheduled)}</div>
          </div>
        </div>
        <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por proveedor, clave o RFC..." />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={10} />}>
            {!rows.length ? (
              <StateMessage message="Sin saldos por pagar." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Proveedor</th>
                      <th className="text-right">Facturas</th>
                      <th className="text-right">Saldo</th>
                      <th className="text-right">Programado</th>
                      <th className="text-right">Al corriente</th>
                      <th className="text-right">1-30</th>
                      <th className="text-right">31-60</th>
                      <th className="text-right">61-90</th>
                      <th className="text-right">+90</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.supplier.id} className="hover:bg-base-200">
                        <td>
                          <Link
                            href={`${SUPPLIER_INVOICES_PATH}?supplierId=${row.supplier.id}&status=registered&payment=pending`}
                            className="link link-hover font-medium"
                          >
                            {row.supplier.name}
                          </Link>
                          <div className="text-base-content/60 text-xs">
                            {row.supplier.code} · {row.supplier.rfc}
                            {row.nextDue ? ` · próximo vencimiento ${row.nextDue}` : ""}
                          </div>
                        </td>
                        <td className="text-right tabular-nums">{row.invoices}</td>
                        <td className="text-right font-semibold tabular-nums">
                          {moneyText(row.balance)}
                          {row.balanceUsd > 0 && <div className="text-base-content/60 text-xs font-normal">incluye {moneyText(row.balanceUsd)} USD</div>}
                        </td>
                        <td className={`text-right tabular-nums ${row.scheduled ? "text-info" : "text-base-content/30"}`}>
                          {row.scheduled ? moneyText(row.scheduled) : "-"}
                        </td>
                        {cell(row.current)}
                        {cell(row.d1_30, true)}
                        {cell(row.d31_60, true)}
                        {cell(row.d61_90, true)}
                        {cell(row.d90, true)}
                        <td className="text-right whitespace-nowrap">
                          {canSchedule && (
                            <Link href={newSupplierPaymentHref(row.supplier.id)} className="btn btn-ghost btn-xs">
                              Programar pago
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-semibold">
                      <td>Total</td>
                      <td />
                      <td className="text-right tabular-nums">{moneyText(totals.balance)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.scheduled)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.current)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d1_30)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d31_60)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d61_90)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d90)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </PendingSwap>
        </ListBody>
      </ListLayout>
    </PendingNavigationRoot>
  );
}
