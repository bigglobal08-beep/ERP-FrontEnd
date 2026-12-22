import {
  BookOpen,
  Boxes,
  Building2,
  FileText,
  Landmark,
  type LucideIcon,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
  UsersRound,
} from "lucide-react";
import type { DocModuleKey } from "@/lib/docs/types";

export const DOC_MODULE_ICONS: Record<DocModuleKey, LucideIcon> = {
  start: BookOpen,
  sales: ShoppingCart,
  purchases: FileText,
  inventory: Boxes,
  invoicing: Receipt,
  payables: Landmark,
  catalogs: Package,
  branches: Building2,
  fleet: Truck,
  hr: UsersRound,
  settings: Settings,
};

/** Color de cada módulo en chips y diagramas (clases de daisyUI: siguen a la plantilla de Apariencia). */
export const DOC_MODULE_TONE: Record<DocModuleKey, string> = {
  start: "badge-neutral",
  sales: "badge-primary",
  purchases: "badge-secondary",
  inventory: "badge-accent",
  invoicing: "badge-success",
  payables: "badge-warning",
  catalogs: "badge-info",
  branches: "badge-neutral",
  fleet: "badge-warning",
  hr: "badge-info",
  settings: "badge-neutral",
};
