import Link from "next/link";
import { fetchDocumentFormats } from "@/app/actions/documentFormats-actions";
import { fetchCanvasFormats } from "@/app/actions/documentCanvas-actions";
import { fetchDesignedDocuments } from "@/app/actions/documentDesigner-actions";
import CanvasFormats from "@/components/settings/documentCanvas/CanvasFormats";
import DocumentsDesigner from "@/components/settings/documentDesigner/DocumentsDesigner";
import DocumentFormatsSettings from "@/components/settings/documentFormats/DocumentFormatsSettings";
import FormatsTabs from "@/components/settings/documentFormats/FormatsTabs";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { managesCanvasFormats, managesDocumentFormats } from "@/lib/documentFormats/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Ajustes → Formatos de documentos: logo y color de los PDF (dueño), formato de cotizaciones, pedidos y órdenes, y
// los documentos propios por bloques.
export default async function DocumentFormatsPage() {
  const { user } = await getCurrentTenantUser();
  if (!managesDocumentFormats(user)) return <StateMessage variant="forbidden" message="No tienes permiso para administrar los formatos de documentos." />;
  const [res, designed] = await Promise.all([fetchDocumentFormats(), fetchDesignedDocuments()]);
  // Quien solo administra documentos propios (Facturación) no diseña cotizaciones ni órdenes
  const canvases = managesCanvasFormats(user) ? await fetchCanvasFormats() : null;
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li>
            <Link href="/app/settings">Ajustes</Link>
          </li>
          <li>Formatos de documentos</li>
        </ul>
      </div>
      <PageTitle title="Formatos de documentos" />
      <FormatsTabs
        system={<DocumentFormatsSettings initial={res.data} />}
        canvas={
          canvases && !canvases.success ? (
            <StateMessage variant="error" message={canvases.message} />
          ) : (
            <CanvasFormats groups={canvases?.data ?? []} brand={{ color: res.data.brand.color, logoUrl: res.data.brand.logoUrl }} />
          )
        }
        own={designed.success ? <DocumentsDesigner groups={designed.data ?? []} /> : <StateMessage variant="error" message={designed.message} />}
      />
    </>
  );
}
