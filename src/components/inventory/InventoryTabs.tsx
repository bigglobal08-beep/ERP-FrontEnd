import Link from "next/link";
import { inventoryTabHref, type InventoryTab } from "@/lib/inventory/routes";

const TABS = [
  { id: "stock", label: "Existencias" },
  { id: "documents", label: "Documentos" },
  { id: "putaway", label: "Por acomodar" },
  { id: "counts", label: "Conteos" },
] as const;

/** Pestañas de Inventario: van en la URL (?tab=) para que cada una cargue solo lo suyo. */
export default function InventoryTabs({ current }: { current: InventoryTab }) {
  return (
    <div role="tablist" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
      {TABS.map((tab) => (
        <Link key={tab.id} role="tab" href={inventoryTabHref(tab.id)} aria-selected={current === tab.id} className={`tab whitespace-nowrap ${current === tab.id ? "tab-active" : ""}`}>
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
