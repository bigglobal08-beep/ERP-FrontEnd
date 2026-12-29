import Link from "next/link";
import { RELATIONS, type IDocumentRelation } from "@/lib/documents/relations";

/** Marcas de un documento con otros trámites (devolución, nota de crédito, viaje...). Con uno solo, la marca lo abre. */
export default function RelationBadges({ relations, size = "sm" }: { relations: IDocumentRelation[] | undefined; size?: "xs" | "sm" }) {
  if (!relations?.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {relations.map(({ type, count, items, state }) => {
        const relation = RELATIONS[type];
        // Un tipo nuevo del back que esta versión del front no conoce
        if (!relation) return null;
        const current = state ? relation.states?.[state] : undefined;
        const className = `badge badge-soft whitespace-nowrap ${size === "xs" ? "badge-xs" : "badge-sm"} ${current?.badge ?? relation.badge}`;
        const folios = items.map((item) => item.folio ?? "borrador").join(", ");
        const title = folios ? `${relation.label}: ${folios}${count > items.length ? ` y ${count - items.length} más` : ""}` : relation.label;
        const text = `${relation.label}${current ? `: ${current.label}` : ""}${count > 1 ? ` ×${count}` : ""}`;
        return count === 1 && items.length === 1 && relation.href ? (
          <Link key={type} href={relation.href(items[0].id)} className={`${className} hover:underline`} title={title}>
            {text}
          </Link>
        ) : (
          <span key={type} className={className} title={title}>
            {text}
          </span>
        );
      })}
    </span>
  );
}
