/** Pide un PDF a un route handler (POST) y regresa el archivo o el mensaje de error. */
export async function requestPdf(path: string, body: unknown, signal?: AbortSignal): Promise<{ blob: Blob } | { error: string }> {
  try {
    const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal });
    // Con la sesión vencida la respuesta es la página de acceso, no un PDF
    if (response.ok && response.headers.get("content-type")?.includes("application/pdf")) return { blob: await response.blob() };
    const isText = response.headers.get("content-type")?.includes("text/plain");
    return { error: (isText && (await response.text())) || "No se pudo generar el PDF. Recarga la página e intenta de nuevo." };
  } catch {
    return { error: "No se pudo conectar con el servidor." };
  }
}
