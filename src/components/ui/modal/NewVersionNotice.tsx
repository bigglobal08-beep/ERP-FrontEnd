"use client";

import { unstable_isUnrecognizedActionError as isUnrecognizedAction } from "next/navigation";
import { useEffect } from "react";
import { askReload } from "./modal";

/** Pestaña abierta desde antes de publicar una versión: sus acciones ya no existen en el servidor. Pide recargar en vez de fallar en silencio. */
export default function NewVersionNotice() {
  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (!isUnrecognizedAction(event.reason)) return;
      event.preventDefault();
      askReload();
    };
    window.addEventListener("unhandledrejection", onRejection);
    return () => window.removeEventListener("unhandledrejection", onRejection);
  }, []);

  return null;
}
