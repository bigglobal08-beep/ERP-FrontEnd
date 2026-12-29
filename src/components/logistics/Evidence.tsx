import { formatDateTime } from "@/lib/fleet/trips";
import type { IVisitDetail } from "@/lib/logistics/interface";

const STEP_LABELS = { start: "Salida", finish: "Cierre", fail: "No se pudo" } as const;

/** Lo que dejó el chofer desde su celular: fotos, firma y dónde estaba; y los avisos al cliente. */
export default function Evidence({ visit }: { visit: IVisitDetail }) {
  if (!visit.photos.length && !visit.signatureUrl && !visit.locations.length && !visit.emails.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-semibold">Evidencia</h2>
      <div className="flex flex-wrap items-start gap-3">
        {visit.photos.map(
          (photo, index) =>
            photo.url && (
              <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer" title={[formatDateTime(photo.at), photo.by].filter(Boolean).join(" · ")}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada que caduca: no pasa por el optimizador */}
                <img src={photo.url} alt={`Foto ${index + 1}`} className="rounded-box border-base-300 size-28 border object-cover" />
              </a>
            ),
        )}
        {visit.signatureUrl && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada que caduca: no pasa por el optimizador */}
            <img src={visit.signatureUrl} alt="Firma" className="rounded-box border-base-300 h-28 border bg-white object-contain" />
            <figcaption className="text-base-content/60 text-xs">Firma{visit.receivedByName ? ` de ${visit.receivedByName}` : ""}</figcaption>
          </figure>
        )}
      </div>
      <ul className="mt-3 flex flex-col gap-1 text-sm">
        {visit.locations.map((item) => (
          <li key={item.at}>
            {STEP_LABELS[item.step]} ·{" "}
            <a className="link" href={`https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`} target="_blank" rel="noreferrer">
              Ver ubicación
            </a>
            <span className="text-base-content/60">
              {" "}
              · {formatDateTime(item.at)}
              {item.accuracy !== null && ` · ±${Math.round(item.accuracy)} m`}
            </span>
          </li>
        ))}
        {visit.emails.map((item) => (
          <li key={item.at} className={item.ok ? "" : "text-error"}>
            {item.ok ? "Se avisó al cliente" : `No se pudo avisar al cliente (${item.error ?? "error"})`} · {item.to.join(", ")}
            <span className="text-base-content/60"> · {formatDateTime(item.at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
