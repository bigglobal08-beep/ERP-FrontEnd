import CountBadge from "@/components/ui/CountBadge";
import type { StageCounts } from "@/lib/documents/stages";
import Link from "next/link";
import { inventoryTabHref, type InventoryTab } from "@/lib/inventory/routes";

const TABS = [
  { id: "stock", label: "Existencias" },
  { id: "documents", label: "Documentos" },
  { id: "putaway", label: "Por acomodar" },
  { id: "counts", label: "Conteos" },
] as const;

/** Pestañas de Inventario: van en la URL (?tab=) para que cada una cargue solo lo suyo. */
export default function InventoryTabs({ current, counts }: { current: InventoryTab; counts?: StageCounts }) {
  return (
    <div role="tablist" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
      {TABS.map((tab) => (
        <Link key={tab.id} role="tab" href={inventoryTabHref(tab.id)} aria-selected={current === tab.id} className={`tab whitespace-nowrap ${current === tab.id ? "tab-active" : ""}`}>
          {tab.label}
          <CountBadge value={counts?.[tab.id]} active={current === tab.id} />
        </Link>
      ))}
    </div>
  );
}
