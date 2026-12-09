"use client";

import { useState, useSyncExternalStore } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";
import { dismissEmployeePassword, wasEmployeePasswordDismissed } from "@/lib/tenantAuth/employeePassword";
import EmployeePasswordForm from "./EmployeePasswordForm";

/**
 * Recomendación opcional para el empleado que todavía entra con su NIP: crear una contraseña. "Ahora no" (o cerrar)
 * no llama nada y la guarda en sessionStorage: no vuelve a salir en esta sesión, sí en el siguiente inicio de sesión.
 */
const noSubscribe = () => () => {};

export default function EmployeePasswordPrompt({ employeeId }: { employeeId: string }) {
  // sessionStorage solo existe en el navegador: en el servidor se toma como cerrado y el diálogo sale al hidratar
  const dismissed = useSyncExternalStore(noSubscribe, () => wasEmployeePasswordDismissed(employeeId), () => true);
  const [closed, setClosed] = useState(false);

  if (dismissed || closed) return null;

  const close = () => {
    dismissEmployeePassword(employeeId);
    setClosed(true);
  };

  return (
    <FormDialog title="Crea tu contraseña" onClose={close}>
      <p className="mb-4 text-sm">
        Hoy entras con tu NIP. Crea una contraseña para entrar con tu número de empleado y tu contraseña. Tu NIP
        seguirá sirviendo para checar.
      </p>
      <EmployeePasswordForm onCancel={close} onSaved={() => setClosed(true)} />
    </FormDialog>
  );
}
