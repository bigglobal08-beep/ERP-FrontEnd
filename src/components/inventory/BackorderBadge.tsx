/** Etiqueta de un traspaso pendiente de otro: Backorder (faltó existencia al enviar) o Por recibir (no llegó al recibir). */
export default function BackorderBadge({
  stage,
  folio,
  size = "sm",
  className = "",
}: {
  stage?: "send" | "receive" | null;
  folio: string | null;
  size?: "xs" | "sm";
  className?: string;
}) {
  const receive = stage === "receive";
  return (
    <span
      className={`badge badge-soft ${size === "xs" ? "badge-xs" : "badge-sm"} ${receive ? "badge-info" : "badge-warning"} ${className}`}
      title={receive ? `No llegó al recibir ${folio ?? ""}` : `Pendiente de ${folio ?? ""}`}
    >
      {receive ? "Por recibir" : "Backorder"}
    </span>
  );
}
