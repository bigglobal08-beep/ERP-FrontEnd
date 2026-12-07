"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";

// Encabezado de tabla que ordena la lista en el back (?order=columna:asc|desc, la lista viene paginada).
// Clic: ascendente -> descendente -> orden por defecto. Los vacíos van al final (lo resuelve el back).
export default function SortableHeader({
  field,
  label,
  className = "",
  align = "left",
}: {
  field: string;
  label: string;
  className?: string;
  align?: "left" | "right";
}) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [currentField, currentDir] = (searchParams.get("order") ?? "").split(":");
  const direction = currentField === field ? currentDir : null;

  const cycle = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (direction === "asc") params.set("order", `${field}:desc`);
    else if (direction === "desc") params.delete("order");
    else params.set("order", `${field}:asc`);
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };

  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <th className={className} aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}>
      <button
        type="button"
        className={`hover:text-base-content inline-flex items-center gap-1 ${align === "right" ? "w-full justify-end" : ""} ${direction ? "text-base-content" : ""}`}
        onClick={cycle}
        title={`Ordenar por ${label.toLowerCase()}`}
      >
        {label}
        <Icon className={`size-3 ${direction ? "" : "opacity-30"}`} />
      </button>
    </th>
  );
}
