"use client";

import { useRouter } from "next/navigation";
import { modalConfirm } from "@/components/ui/modal/modal";
import { isMissingSignature } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { MY_SIGNATURE_PATH } from "@/lib/portal/interface";

/** Si el back respondió 409 "Primero guarda tu firma", ofrece ir a Mi firma. Regresa true si era ese caso. */
export default function useMissingSignature() {
  const router = useRouter();
  return async (response: ActionResponse<unknown>) => {
    if (!isMissingSignature(response)) return false;
    const go = await modalConfirm(`${response.message}. Sin firma no puedes pedir ni firmar permisos ni vacaciones.`, {
      title: "Falta tu firma",
      confirmText: "Ir a Mi firma",
      cancelText: "Ahora no",
    });
    if (go) router.push(MY_SIGNATURE_PATH);
    return true;
  };
}
