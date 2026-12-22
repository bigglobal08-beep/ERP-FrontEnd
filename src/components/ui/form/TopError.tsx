import { TriangleAlert } from "lucide-react";

/** Error que no es de un campo (ej. de la selección o del estado), arriba de un modal o de una tabla. */
export default function TopError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="alert alert-error alert-soft mb-3 text-sm">
      <TriangleAlert className="size-4" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
