import { UserCheck } from "lucide-react";

type Role = { savedName: string | null; editable: boolean; required: boolean } | null;

/**
 * Almacenistas del documento (Surtió / Recibió). Ya no se eligen: quedan a nombre del usuario que aplica, envía,
 * autoriza o recibe (acuerdo del comité, 19/12/2026). Aquí solo se muestra quién fue o que se registrará al hacerlo.
 */
export default function StaffPanel({ picker, receiver }: { picker: Role; receiver: Role }) {
  if (!picker && !receiver) return null;
  const field = (label: string, role: NonNullable<Role>) => (
    <div className="flex min-w-48 flex-col gap-0.5">
      <span className="text-xs font-medium">{label}</span>
      {role.savedName ? (
        <span className="text-sm">{role.savedName}</span>
      ) : (
        <span className="text-base-content/60 text-sm">{role.editable ? "Tú, al hacerlo" : "Quien lo haga"}</span>
      )}
    </div>
  );
  return (
    <section className="border-base-300 rounded-box mb-3 flex flex-wrap items-center gap-4 border p-3">
      <UserCheck className="text-base-content/50 size-5" aria-hidden="true" />
      {picker && field("Surtió", picker)}
      {receiver && field("Recibió", receiver)}
    </section>
  );
}
