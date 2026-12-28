import Link from "next/link";
import { fetchReceivables } from "@/app/actions/invoices-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { moneyText } from "@/lib/invoices/interface";
import { INVOICES_PATH, INVOICES_REQUIRED_MODULES, newPaymentHref, PAYMENTS_PERMISSION, statementHref } from "@/lib/invoices/routes";
import { allValues, parseListParams, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const cell = (value: number, strong = false) => (
  <td className={`text-right tabular-nums ${value ? (strong ? "text-error font-medium" : "") : "text-base-content/30"}`}>{value ? moneyText(value) : "-"}</td>
);

/** Cuentas por cobrar: saldo por cliente con su antigüedad (al corriente, 1-30, 31-60, 61-90, +90) y su límite de crédito. */
export default async function ReceivablesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!INVOICES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Facturación. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, PAYMENTS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las cuentas por cobrar." />;
  const canRegister = canOperate(access, "register", "create");
  const { search } = parseListParams(params);
  const branchParam = allValues(params, "branchId")[0];
  const res = await fetchReceivables({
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
        <PageTitle title="Cuentas por cobrar" />
        <div className="stats stats-horizontal bg-base-200 mb-3 overflow-x-auto">
          <div className="stat py-2">
            <div className="stat-title">Por cobrar</div>
            <div className="stat-value text-xl">{moneyText(totals.balance)}</div>
          </div>
          <div className="stat py-2">
            <div className="stat-title">Al corriente</div>
            <div className="stat-value text-xl">{moneyText(totals.current)}</div>
          </div>
          <div className="stat py-2">
            <div className="stat-title">Vencido</div>
            <div className="stat-value text-error text-xl">{moneyText(totals.overdue)}</div>
          </div>
        </div>
        <ListToolbar filterGroups={filterGroups} searchPlaceholder="Buscar por cliente, clave o RFC..." />
        <ListBody>
          <PendingSwap skeleton={<TableSkeleton rows={10} columns={10} />}>
            {!rows.length ? (
              <StateMessage message="Sin saldos por cobrar." />
            ) : (
              <div className={TABLE_WRAPPER}>
                <table className="table table-sm">
                  <thead className={STICKY_HEAD}>
                    <tr>
                      <th>Cliente</th>
                      <th className="text-right">Facturas</th>
                      <th className="text-right">Saldo</th>
                      <th className="text-right">Al corriente</th>
                      <th className="text-right">1-30</th>
                      <th className="text-right">31-60</th>
                      <th className="text-right">61-90</th>
                      <th className="text-right">+90</th>
                      <th className="text-right">Límite</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.clientId} className="hover:bg-base-200">
                        <td>
                          <Link href={`${INVOICES_PATH}?clientId=${row.clientId}&status=stamped`} className="link link-hover font-medium">
                            {row.name}
                          </Link>
                          <div className="text-base-content/60 text-xs">
                            {row.code} · {row.rfc}
                            {row.oldestDue ? ` · vencido desde ${row.oldestDue}` : ""}
                          </div>
                        </td>
                        <td className="text-right tabular-nums">{row.invoices}</td>
                        <td className="text-right font-semibold tabular-nums">
                          {moneyText(row.balance)}
                          {row.balanceUsd > 0 && <div className="text-base-content/60 text-xs font-normal">incluye {moneyText(row.balanceUsd)} USD</div>}
                          {row.advanceAvailable > 0 && <div className="text-success text-xs font-normal">a favor {moneyText(row.advanceAvailable)}</div>}
                        </td>
                        {cell(row.current)}
                        {cell(row.d30, true)}
                        {cell(row.d60, true)}
                        {cell(row.d90, true)}
                        {cell(row.d90plus, true)}
                        <td className={`text-right tabular-nums ${row.creditLimit !== null && row.balance > row.creditLimit ? "text-error" : ""}`}>
                          {row.creditLimit !== null ? moneyText(row.creditLimit) : "-"}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          <Link href={statementHref(row.clientId)} className="btn btn-ghost btn-xs">
                            Estado de cuenta
                          </Link>
                          {canRegister && (
                            <Link href={newPaymentHref(row.clientId)} className="btn btn-ghost btn-xs">
                              Cobrar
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
                      <td className="text-right tabular-nums">
                        {moneyText(totals.balance)}
                        {totals.advanceAvailable > 0 && <div className="text-success text-xs font-normal">a favor {moneyText(totals.advanceAvailable)}</div>}
                      </td>
                      <td className="text-right tabular-nums">{moneyText(totals.current)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d30)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d60)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d90)}</td>
                      <td className="text-right tabular-nums">{moneyText(totals.d90plus)}</td>
                      <td />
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
