import Link from "next/link";
import DocsHome from "@/components/docs/DocsHome";
import PageTitle from "@/components/ui/PageTitle";
import {
  canSeeDoc,
  DOC_ARTICLES,
  DOC_MODULES,
  type DocModuleKey,
} from "@/lib/docs";
import { docAccessOf } from "@/lib/docs/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Ajustes › Documentación: manual por módulo con buscador. Cada quien ve los temas de lo que puede usar.
export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; module?: string }>;
}) {
  const [{ user, modules }, params] = await Promise.all([
    getCurrentTenantUser(),
    searchParams,
  ]);
  const access = docAccessOf(modules, user.role === "owner");
  const articles = DOC_ARTICLES.filter((article) => canSeeDoc(article, access));
  const initialModule = DOC_MODULES.some((item) => item.key === params.module)
    ? (params.module as DocModuleKey)
    : null;
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li>
            <Link href="/app/settings">Ajustes</Link>
          </li>
          <li>Documentación</li>
        </ul>
      </div>
      <PageTitle title="Documentación" />
      <DocsHome
        articles={articles}
        initialQuery={typeof params.q === "string" ? params.q : ""}
        initialModule={initialModule}
      />
    </>
  );
}
