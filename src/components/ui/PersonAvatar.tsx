"use client";

import { useState } from "react";

// Clases completas para que Tailwind las detecte
const SIZES = {
  xs: { box: "w-6", text: "text-xs" },
  sm: { box: "w-8", text: "text-sm" },
  md: { box: "w-14", text: "text-xl" },
  lg: { box: "w-24", text: "text-4xl" },
} as const;

/**
 * Foto redonda de una persona o, si no tiene o no carga, su inicial. Decorativo: siempre va junto al nombre.
 * photoUrl es una URL firmada de 1 hora; se recuerda cuál falló, así que con una nueva se vuelve a intentar.
 */
export default function PersonAvatar({
  name,
  photoUrl,
  size = "sm",
}: {
  name: string;
  photoUrl?: string | null;
  size?: keyof typeof SIZES;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { box, text } = SIZES[size];

  return (
    <div className="avatar avatar-placeholder shrink-0" aria-hidden="true">
      <div className={`bg-primary/15 text-primary rounded-full ${box}`}>
        {photoUrl && photoUrl !== failedUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada de 1 hora: no pasa por next/image
          <img
            src={photoUrl}
            alt=""
            className="size-full object-cover"
            onError={() => setFailedUrl(photoUrl)}
            // Pudo fallar antes de que React atendiera onError (HTML del servidor)
            ref={(image) => {
              if (image?.complete && !image.naturalWidth) setFailedUrl(photoUrl);
            }}
          />
        ) : (
          <span className={`font-semibold ${text}`}>{name.charAt(0).toUpperCase()}</span>
        )}
      </div>
    </div>
  );
}
