import {
  ArrowRight,
  CircleAlert,
  ExternalLink,
  KeyRound,
  Lightbulb,
  ListChecks,
  Search,
} from "lucide-react";
import Link from "next/link";
import {
  DOC_KIND_LABELS,
  DOC_MODULE_LABELS,
  DOCS_PATH,
  docHref,
  type IDocArticle,
} from "@/lib/docs";
import DocFlow from "./DocFlow";
import DocText from "./DocText";
import { DOC_MODULE_ICONS, DOC_MODULE_TONE } from "./docIcons";

const H2 = "scroll-mt-24 text-xl font-semibold";
/** Al llegar con #paso-3 (desde el buscador) se resalta ese bloque. */
const TARGET =
  "scroll-mt-24 rounded-box transition-shadow target:ring-2 target:ring-primary target:ring-offset-2 target:ring-offset-base-100";

/** Un artículo de la Documentación. visible: los slugs que el usuario puede abrir (para ligas y relacionados). */
export default function DocArticleView({
  article,
  visible,
}: {
  article: IDocArticle;
  visible: Map<string, IDocArticle>;
}) {
  const Icon = DOC_MODULE_ICONS[article.module];
  const screen = article.screens?.find((item) => item !== "/app");
  const related = (article.related ?? [])
    .map((slug) => visible.get(slug))
    .filter((item): item is IDocArticle => !!item);
  const toc = [
    ...(article.flow ? [{ id: "flujo", label: "Cómo fluye" }] : []),
    ...(article.steps?.length ? [{ id: "pasos", label: "Paso a paso" }] : []),
    ...(article.sections ?? []).map((section, index) => ({
      id: `seccion-${index + 1}`,
      label: section.title,
    })),
    ...(article.links?.length
      ? [{ id: "se-conecta", label: "Se conecta con" }]
      : []),
    ...(article.faqs?.length
      ? [{ id: "preguntas", label: "Preguntas frecuentes" }]
      : []),
  ];

  return (
    <div className="grid max-w-6xl gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <article className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link
              href={`${DOCS_PATH}?module=${article.module}`}
              className={`badge badge-soft gap-1 ${DOC_MODULE_TONE[article.module]}`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {DOC_MODULE_LABELS[article.module]}
            </Link>
            <span className="badge badge-ghost">
              {DOC_KIND_LABELS[article.kind]}
            </span>
          </div>
          <h1 className="app-title text-3xl font-bold break-words md:text-4xl">
            {article.title}
          </h1>
          <p className="text-base-content/80 text-lg">{article.summary}</p>
          <div className="flex flex-wrap gap-2">
            {screen && (
              <Link href={screen} className="btn btn-primary btn-sm">
                Ir a la pantalla
                <ExternalLink className="size-4" aria-hidden="true" />
              </Link>
            )}
            <Link href={DOCS_PATH} className="btn btn-ghost btn-sm">
              <Search className="size-4" aria-hidden="true" />
              Buscar otro tema
            </Link>
          </div>
        </header>

        {(article.before?.length || article.permission) && (
          <div className="grid gap-3 md:grid-cols-2">
            {!!article.before?.length && (
              <div
                role="note"
                className="alert alert-soft alert-info items-start"
              >
                <ListChecks
                  className="mt-0.5 size-5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Antes de empezar</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-sm">
                    {article.before.map((item) => (
                      <li key={item}>
                        <DocText text={item} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            {article.permission && (
              <div role="note" className="alert alert-soft items-start">
                <KeyRound
                  className="mt-0.5 size-5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Permiso que necesitas</p>
                  <p className="mt-1 text-sm">
                    <DocText text={article.permission} />
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {article.flow && (
          <section id="flujo" className="flex flex-col gap-3">
            <h2 className={H2}>Cómo fluye</h2>
            <DocFlow flow={article.flow} />
          </section>
        )}

        {!!article.steps?.length && (
          <section id="pasos" className="flex flex-col gap-3">
            <h2 className={H2}>Paso a paso</h2>
            <ol className="flex flex-col">
              {article.steps.map((step, index) => (
                <li
                  key={step.title}
                  id={`paso-${index + 1}`}
                  className={`relative flex gap-4 pb-6 last:pb-0 ${TARGET}`}
                >
                  {index < article.steps!.length - 1 && (
                    <span
                      className="bg-base-300 absolute top-9 bottom-0 left-4 w-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span className="bg-primary text-primary-content relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold">
                    {index + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="text-base-content/85 leading-relaxed">
                      <DocText text={step.body} />
                    </p>
                    {step.tip && (
                      <p className="bg-warning/10 flex items-start gap-2 rounded-field p-2 text-sm">
                        <Lightbulb
                          className="text-warning mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          <DocText text={step.tip} />
                        </span>
                      </p>
                    )}
                    {step.href && (
                      <Link
                        href={step.href}
                        className="btn btn-outline btn-primary btn-xs self-start"
                      >
                        Llévame ahí
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {(article.sections ?? []).map((section, index) => (
          <section
            key={section.title}
            id={`seccion-${index + 1}`}
            className={`flex flex-col gap-2 ${TARGET}`}
          >
            <h2 className={H2}>{section.title}</h2>
            {Array.isArray(section.body) ? (
              <ul className="flex list-disc flex-col gap-1.5 pl-5 leading-relaxed">
                {section.body.map((item) => (
                  <li key={item}>
                    <DocText text={item} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="leading-relaxed">
                <DocText text={section.body} />
              </p>
            )}
          </section>
        ))}

        {!!article.links?.length && (
          <section id="se-conecta" className="flex flex-col gap-3">
            <h2 className={H2}>Se conecta con</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {article.links.map((link) => {
                const LinkIcon = DOC_MODULE_ICONS[link.module];
                const target = link.slug ? visible.get(link.slug) : undefined;
                const body = (
                  <>
                    <span
                      className={`badge badge-soft gap-1 ${DOC_MODULE_TONE[link.module]}`}
                    >
                      <LinkIcon className="size-3.5" aria-hidden="true" />
                      {DOC_MODULE_LABELS[link.module]}
                    </span>
                    <span className="text-sm leading-snug">{link.text}</span>
                    {target && (
                      <span className="text-primary mt-auto text-xs font-medium">
                        {target.title} →
                      </span>
                    )}
                  </>
                );
                return target ? (
                  <Link
                    key={link.text}
                    href={docHref(target.slug)}
                    className="card card-border bg-base-100 flex flex-col gap-2 p-3 transition-colors hover:bg-base-200"
                  >
                    {body}
                  </Link>
                ) : (
                  <div
                    key={link.text}
                    className="card card-border bg-base-100 flex flex-col gap-2 p-3"
                  >
                    {body}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!!article.faqs?.length && (
          <section id="preguntas" className="flex flex-col gap-2">
            <h2 className={H2}>Preguntas frecuentes</h2>
            {article.faqs.map((faq, index) => (
              <details
                key={faq.q}
                id={`pregunta-${index + 1}`}
                className={`collapse-arrow bg-base-100 border-base-300 collapse border ${TARGET}`}
              >
                <summary className="collapse-title flex items-center gap-2 font-medium">
                  <CircleAlert
                    className="text-base-content/50 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {faq.q}
                </summary>
                <div className="collapse-content leading-relaxed">
                  <DocText text={faq.a} />
                </div>
              </details>
            ))}
          </section>
        )}
      </article>

      <aside className="flex flex-col gap-6 lg:sticky lg:top-4 lg:self-start">
        {toc.length > 1 && (
          <nav aria-label="En este artículo" className="hidden lg:block">
            <p className="text-base-content/60 mb-2 text-xs font-semibold uppercase">
              En este artículo
            </p>
            <ul className="flex flex-col gap-1 border-l border-base-300 text-sm">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="hover:text-primary -ml-px block border-l border-transparent py-0.5 pl-3 hover:border-primary"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {!!related.length && (
          <div>
            <p className="text-base-content/60 mb-2 text-xs font-semibold uppercase">
              Relacionados
            </p>
            <ul className="flex flex-col gap-2">
              {related.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={docHref(item.slug)}
                    className="card card-border bg-base-100 block p-3 text-sm transition-colors hover:bg-base-200"
                  >
                    <span className="font-medium">{item.title}</span>
                    <span className="text-base-content/60 block text-xs">
                      {DOC_KIND_LABELS[item.kind]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
