import type { ReactNode } from "react";

/** Tarjeta de una plantilla de correo: nombre, asunto, texto y sus acciones. La usan Ajustes y los correos de RH. */
export default function EmailTemplateCard({
  name,
  subject,
  body,
  isDefault,
  badge = "Predeterminada",
  note,
  children,
}: {
  name: string;
  subject: string;
  body: string;
  // La que se usa al enviar: va resaltada y con la etiqueta de badge
  isDefault: boolean;
  badge?: string;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`card card-border bg-base-100 ${isDefault ? "border-primary" : ""}`}>
      <div className="card-body gap-2 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold break-words">{name}</h3>
          {isDefault && <span className="badge badge-soft badge-success badge-sm">{badge}</span>}
          {note && <span className="text-base-content/60 text-xs">{note}</span>}
        </div>
        <p className="break-words">
          <span className="text-base-content/60">Asunto: </span>
          {subject}
        </p>
        <p className="text-base-content/70 line-clamp-3 break-words whitespace-pre-line">{body}</p>
        <div className="flex flex-wrap gap-1">{children}</div>
      </div>
    </div>
  );
}
