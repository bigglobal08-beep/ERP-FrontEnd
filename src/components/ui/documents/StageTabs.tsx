"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import CountBadge from "@/components/ui/CountBadge";
import { listHref } from "@/lib/listParams";
import { STAGES, type IStage, type StageCounts, type StageList } from "@/lib/documents/stages";

/**
 * Pestañas por etapa de una lista de documentos, con cuántos hay en cada una (lib/documents/stages.ts). Ponen el
 * filtro de la lista: conservan la búsqueda y los demás filtros. Los números son de toda la sucursal, sin esos filtros.
 */
export default function StageTabs({ list, counts }: { list: StageList; counts: StageCounts }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const stages: IStage[] = STAGES[list];
  const keys = [...new Set(stages.flatMap((stage) => Object.keys(stage.params)))];
  const clear: Record<string, null> = Object.fromEntries([...keys, "page"].map((key) => [key, null]));
  const matches = (stage: IStage) =>
    keys.every((key) => {
      const values = searchParams.getAll(key).filter(Boolean);
      return stage.params[key] ? values.length === 1 && values[0] === stage.params[key] : !values.length;
    });
  const all = keys.every((key) => !searchParams.get(key));
  const tab = (key: string, label: string, href: string, active: boolean, count?: number) => (
    <Link key={key} href={href} aria-current={active ? "page" : undefined} className={`tab whitespace-nowrap ${active ? "tab-active" : ""}`}>
      {label}
      <CountBadge value={count} active={active} />
    </Link>
  );

  return (
    <nav aria-label="Etapas" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
      {tab("all", "Todos", listHref(pathname, searchParams, clear), all)}
      {stages.map((stage) => tab(stage.key, stage.label, listHref(pathname, searchParams, { ...clear, ...stage.params }), matches(stage), counts?.[stage.key]))}
    </nav>
  );
}
