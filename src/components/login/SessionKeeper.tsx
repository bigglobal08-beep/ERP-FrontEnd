"use client";

import { useEffect } from "react";
import { tenantLogin } from "@/app/actions/tenantAuth-actions";
import { modalError, modalPrompt, setSessionExpiredHandler } from "@/components/ui/modal/modal";

/**
 * Sesión vencida a mitad de una captura: en lugar de mandar al login (y perder lo capturado) pide la contraseña ahí
 * mismo y renueva la cookie. La pantalla no se recarga; el usuario vuelve a dar Guardar. Si cancela, sigue en la
 * pantalla con lo capturado y puede copiarlo antes de salir.
 */
export default function SessionKeeper({ identifier, name }: { identifier: string; name: string }) {
  useEffect(() => {
    // Si varias acciones fallan a la vez, se pide la contraseña una sola vez
    let pending: Promise<boolean> | null = null;

    const renew = async (): Promise<boolean> => {
      let message = `Tu sesión expiró, ${name}. Escribe tu contraseña para continuar: lo que capturaste sigue aquí.`;
      for (;;) {
        const password = await modalPrompt(message, {
          title: "Sesión expirada",
          label: "Contraseña",
          inputType: "password",
          minLength: 1,
          confirmText: "Continuar",
        });
        if (password === null) return false;
        const res = await tenantLogin({ identifier, password });
        if (res.success) return true;
        // 429 (bloqueo) o servidor caído: no tiene caso seguir pidiendo
        if (res.status !== 401 && res.status !== 400) {
          await modalError(res.message);
          return false;
        }
        message = `${res.message} Intenta de nuevo.`;
      }
    };

    setSessionExpiredHandler(() => {
      pending ??= renew().finally(() => {
        pending = null;
      });
      return pending;
    });
    return () => setSessionExpiredHandler(null);
  }, [identifier, name]);

  return null;
}
