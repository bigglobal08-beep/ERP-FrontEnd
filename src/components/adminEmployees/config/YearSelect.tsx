"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/**
 * Año anterior, actual y siguiente. Cambia ?year y la página vuelve a pedir periodos y festivos de ese año.
 * Se lee window.location en el clic para conservar la pestaña (?tab), que se cambia sin navegar.
 */
export default function YearSelect({ year, currentYear }: { year: number; currentYear: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const years = [currentYear - 1, currentYear, currentYear + 1];

  const choose = (value: number) => {
    const params = new URLSearchParams(window.location.search);
    if (value === currentYear) params.delete("year");
    else params.set("year", String(value));
    const query = params.toString();
    startTransition(() => router.push(query ? `?${query}` : window.location.pathname, { scroll: false }));
  };

  return (
    <div className="flex items-center gap-2">
      <div className="join" role="group" aria-label="Año">
        {years.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === year}
            className={`join-item btn btn-sm ${value === year ? "btn-neutral" : ""}`}
            disabled={pending}
            onClick={() => value !== year && choose(value)}
          >
            {value}
          </button>
        ))}
      </div>
      {pending && <span className="loading loading-spinner loading-xs" aria-label="Cargando" />}
    </div>
  );
}
