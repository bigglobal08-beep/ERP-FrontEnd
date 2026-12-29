"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";

/** Periodo de Indicadores y Bitácora (?from=&to=). */
export default function PeriodPicker({ from, to }: { from: string; to: string }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const setDay = (key: "from" | "to", value: string) => {
    if (!value) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("from", key === "from" ? value : from);
    params.set("to", key === "to" ? value : to);
    navigate(`${pathname}?${params.toString()}`);
  };
  return (
    <>
      <label className="flex flex-col gap-1 text-sm">
        Del
        <input type="date" className="input input-sm w-40" value={from} max={to} onChange={(event) => setDay("from", event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Al
        <input type="date" className="input input-sm w-40" value={to} min={from} onChange={(event) => setDay("to", event.target.value)} />
      </label>
    </>
  );
}
