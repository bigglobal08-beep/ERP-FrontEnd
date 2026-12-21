"use client";

import { useEffect, useState } from "react";
import type { ICheckerNoticeSlide } from "@/lib/adminEmployees/checkerNotices";

/** Cada aviso se queda 10 s antes de pasar al siguiente. */
export const NOTICE_ROTATE_MS = 10_000;

/**
 * Un aviso como lo ve la tablet: la imagen (cover) arriba con el título grande y el texto debajo; sin imagen (o si
 * no carga), una tarjeta con el color primario del tema. Lo usa también la vista previa del ERP.
 */
export function NoticeSlideCard({
  slide,
  compact = false,
}: {
  slide: Pick<ICheckerNoticeSlide, "title" | "text" | "imageUrl">;
  compact?: boolean;
}) {
  // La URL firmada puede caducar o fallar: entonces se muestra sin imagen
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = slide.imageUrl && slide.imageUrl !== failedUrl ? slide.imageUrl : null;
  const title = compact ? "text-xl" : "text-3xl sm:text-4xl";
  const text = compact ? "text-sm" : "text-lg sm:text-xl";

  if (!imageUrl) {
    return (
      <div className="bg-primary text-primary-content rounded-box flex size-full flex-col justify-center gap-3 overflow-hidden p-6">
        <p className={`font-bold break-words ${title}`}>{slide.title || "Título del aviso"}</p>
        {slide.text && <p className={`break-words whitespace-pre-line opacity-90 ${text}`}>{slide.text}</p>}
      </div>
    );
  }
  return (
    <div className="bg-base-200 rounded-box flex size-full flex-col overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada externa o blob local */}
      <img src={imageUrl} alt="" className="min-h-0 w-full flex-1 object-cover" onError={() => setFailedUrl(imageUrl)} />
      <div className="flex flex-col gap-1 p-4">
        <p className={`font-bold break-words ${title}`}>{slide.title || "Título del aviso"}</p>
        {slide.text && <p className={`text-base-content/80 break-words whitespace-pre-line ${text}`}>{slide.text}</p>}
      </div>
    </div>
  );
}

/** Carrusel: con varios avisos rotan cada 10 s con fundido y puntos; paused detiene la rotación. */
export default function NoticeCarousel({ slides, paused = false }: { slides: ICheckerNoticeSlide[]; paused?: boolean }) {
  const [index, setIndex] = useState(0);
  const count = slides.length;
  // Si la lista cambia y el índice ya no existe, vuelve al primero
  const current = count ? index % count : 0;

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % count), NOTICE_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (!count) return null;
  return (
    <section aria-label="Avisos" className="flex size-full min-h-0 flex-col gap-2">
      <div className="relative min-h-0 flex-1">
        {slides.map((slide, position) => (
          <div
            key={slide.id}
            aria-hidden={position !== current}
            className={`absolute inset-0 transition-opacity duration-700 ${position === current ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <NoticeSlideCard slide={slide} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="flex justify-center gap-2">
          {slides.map((slide, position) => (
            <span
              key={slide.id}
              aria-hidden="true"
              className={`size-2.5 rounded-full transition-colors ${position === current ? "bg-primary" : "bg-base-300"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
