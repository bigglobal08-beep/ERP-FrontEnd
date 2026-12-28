import { fetchStageCounts } from "@/app/actions/documents-actions";
import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import { fetchPurchaseReceipts, findPurchaseReceipt } from "@/app/actions/purchases-actions";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { allValues, listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { PRODUCTS_MODULE } from "@/lib/products/routes";
import { PURCHASES_PERMISSION, PURCHASES_REQUIRED_MODULES, RECEIPTS_PATH, RETURNS_PATH } from "@/lib/purchases/routes";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import PurchaseDocsList from "./PurchaseDocsList";
import PurchaseReceiptView from "./PurchaseReceiptView";

/** Página de Recepciones o Devoluciones de compra: ?id= detalle, sin nada la lista. */
export default async function PurchaseDocsPage({ kind, searchParams }: { kind: "receipts" | "returns"; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!PURCHASES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return (
      <StateMessage
        variant="forbidden"
        message="No tienes acceso al módulo de Compras. Pídelo a quien administra los usuarios de tu empresa."
      />
    );
  }
  const access = moduleAccess(user, PURCHASES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las compras." />;
  const path = kind === "receipts" ? RECEIPTS_PATH : RETURNS_PATH;
  const title = kind === "receipts" ? "Recepciones" : "Devoluciones";
  const { id, page, limit, search } = parseListParams(params);

  if (id) {
    const res = await findPurchaseReceipt(id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const doc = res.data;
    return (
      <PendingNavigationRoot>
        <div className="breadcrumbs mb-2 text-sm">
          <ul>
            <li>
              <Link href={listHref(path, params)}>{title}</Link>
            </li>
            <li>{doc.folio}</li>
          </ul>
        </div>
        <PageTitle title={`${doc.typeLabel} ${doc.folio ?? ""}`}>
          {doc.fromInspection && <span className="badge badge-warning badge-soft badge-sm">Rechazo de inspección</span>}
          <RelationBadges relations={doc.relations} />
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <PurchaseReceiptView
            key={`${doc.id}-${doc.updatedAt}`}
            doc={doc}
            can={{ inspect: canOperate(access, "inspect", "update"), createReturn: canOperate(access, "createReturn", "update") }}
            canLabel={moduleAccess(user, PRODUCTS_MODULE).read}
          />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  const branchParam = allValues(params, "branchId")[0];
  const branchId = branchParam === "all" ? undefined : branchParam || currentBranchId || undefined;
  const countsRequest = kind === "receipts" ? fetchStageCounts("purchase-receipts", branchId) : undefined;
  const res = await fetchPurchaseReceipts({
    page,
    limit,
    search,
    type: kind === "receipts" ? "purchase_receipt" : "purchase_return",
    inspection: allValues(params, "inspection")[0] === "pending" ? "pending" : undefined,
    branchId,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <PurchaseDocsList
        kind={kind}
        documents={res.data ?? []}
        counts={await countsRequest}
        total={Number(res.dataExtra?.total ?? 0)}
        page={page}
        limit={limit}
        branchFilter={branchFilterGroup(branches, currentBranchId)}
      />
    </PendingNavigationRoot>
  );
}
