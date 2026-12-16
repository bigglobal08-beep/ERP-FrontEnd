import Link from "next/link";
import { fetchGlobalSettings, fetchInvoices, findInvoice } from "@/app/actions/invoices-actions";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { branchFilterGroup } from "@/lib/inventory/routes";
import { INVOICE_STATUS_BADGE, INVOICE_STATUS_LABELS, type InvoiceKind, type InvoiceOperations } from "@/lib/invoices/interface";
import {
  CREDIT_NOTES_PATH,
  CREDIT_NOTES_PERMISSION,
  INVOICES_PATH,
  INVOICES_PERMISSION,
  INVOICES_REQUIRED_MODULES,
  parseInvoiceFilters,
  PAYMENTS_PERMISSION,
} from "@/lib/invoices/routes";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import GlobalInvoiceForm from "./GlobalInvoiceForm";
import InvoiceForm from "./InvoiceForm";
import InvoicesList from "./InvoicesList";
import InvoiceView from "./InvoiceView";

/** Facturas: lista; ?id= la ficha (o la edición del borrador con view_type=form); ?view_type=form una nueva. */
export default async function InvoicesPage({ kind, searchParams }: { kind: InvoiceKind; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!INVOICES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Facturación (requiere Ventas)." />;
  }
  const isNotes = kind === "credit_note";
  const path = isNotes ? CREDIT_NOTES_PATH : INVOICES_PATH;
  const access = moduleAccess(user, isNotes ? CREDIT_NOTES_PERMISSION : INVOICES_PERMISSION);
  if (!access.read)
    return <StateMessage variant="forbidden" message={`No tienes permiso para ver las ${isNotes ? "notas de crédito" : "facturas"} de cliente.`} />;
  const can: InvoiceOperations = {
    creditNote: moduleAccess(user, CREDIT_NOTES_PERMISSION).create,
    payment: canOperate(moduleAccess(user, PAYMENTS_PERMISSION), "register", "create"),
    create: access.create,
    update: access.update,
    delete: access.delete,
    stamp: canOperate(access, "stamp", "update"),
    cancel: canOperate(access, "cancel", "update"),
    email: canOperate(access, "email", "update"),
  };
  const { id, page, limit } = parseListParams(params);
  const isForm = params.view_type === "form";
  const globalSettings = isNotes ? null : (await fetchGlobalSettings()).data;
  const globalEnabled = Boolean(globalSettings?.enabled);
  const breadcrumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(path, params, { id: null, view_type: null })}>{isNotes ? "Notas de crédito" : "Facturas"}</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  if (id) {
    const res = await findInvoice(kind, id);
    if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
    const invoice = res.data;
    if (isForm && invoice.status === "draft" && can.update && invoice.kind === "invoice") {
      return (
        <>
          {breadcrumbs(`Editar borrador`)}
          <PageTitle title="Editar factura (borrador)" />
          <InvoiceForm key={invoice.updatedAt} invoice={invoice} />
        </>
      );
    }
    return (
      <PendingNavigationRoot>
        {breadcrumbs(invoice.folio ?? "Borrador")}
        <PageTitle title={`${invoice.kind === "credit_note" ? "Nota de crédito" : "Factura"} ${invoice.folio ?? "(borrador)"}`}>
          <span className={`badge badge-soft badge-sm ${INVOICE_STATUS_BADGE[invoice.status]}`}>{INVOICE_STATUS_LABELS[invoice.status]}</span>
          {invoice.stamp?.provider === "simulated" && <span className="badge badge-warning badge-soft badge-sm">Simulado · sin validez fiscal</span>}
          {invoice.stamp?.environment === "test" && <span className="badge badge-info badge-soft badge-sm">SW pruebas</span>}
          {invoice.overdue && <span className="badge badge-error badge-soft badge-sm">Vencida</span>}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <InvoiceView key={invoice.updatedAt} invoice={invoice} can={can} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (params.view_type === "global" && can.create && !isNotes) {
    if (!globalEnabled) return <StateMessage variant="error" message="Activa la factura global en Facturación › Configuración." />;
    return (
      <>
        {breadcrumbs("Factura global")}
        <PageTitle title="Nueva factura global (público en general)" />
        <GlobalInvoiceForm branches={branches} currentBranchId={currentBranchId} periodicity={globalSettings!.periodicity} />
      </>
    );
  }

  if (isForm && can.create && !isNotes) {
    return (
      <>
        {breadcrumbs("Nueva")}
        <PageTitle title="Nueva factura" />
        <InvoiceForm invoice={null} />
      </>
    );
  }

  const filters = parseInvoiceFilters(params, currentBranchId);
  const res = await fetchInvoices(kind, { ...filters, page, limit });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <InvoicesList
        kind={kind}
        invoices={res.data ?? []}
        total={res.total ?? 0}
        page={res.page ?? page}
        limit={res.limit ?? limit}
        canCreate={can.create}
        globalEnabled={globalEnabled}
        branchFilter={branchFilterGroup(branches, currentBranchId)}
      />
    </PendingNavigationRoot>
  );
}
