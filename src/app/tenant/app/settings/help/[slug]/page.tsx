import Link from "next/link";
import DocArticleView from "@/components/docs/DocArticleView";
import StateMessage from "@/components/ui/StateMessage";
import {
  canSeeDoc,
  DOC_ARTICLES,
  DOC_MODULE_LABELS,
  DOCS_PATH,
  findDoc,
} from "@/lib/docs";
import { docAccessOf } from "@/lib/docs/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function HelpArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, { user, modules }] = await Promise.all([
    params,
    getCurrentTenantUser(),
  ]);
  const access = docAccessOf(modules, user.role === "owner");
  const article = findDoc(slug);
  if (!article || !canSeeDoc(article, access)) {
    return (
      <StateMessage
        variant="error"
        message="Este tema no existe o es de un módulo que no tienes."
      >
        <Link href={DOCS_PATH} className="btn btn-sm">
          Ir a la Documentación
        </Link>
      </StateMessage>
    );
  }
  const visible = new Map(
    DOC_ARTICLES.filter((item) => canSeeDoc(item, access)).map((item) => [
      item.slug,
      item,
    ]),
  );
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li>
            <Link href="/app/settings">Ajustes</Link>
          </li>
          <li>
            <Link href={DOCS_PATH}>Documentación</Link>
          </li>
          <li>
            <Link href={`${DOCS_PATH}?module=${article.module}`}>
              {DOC_MODULE_LABELS[article.module]}
            </Link>
          </li>
        </ul>
      </div>
      <DocArticleView article={article} visible={visible} />
    </>
  );
}
