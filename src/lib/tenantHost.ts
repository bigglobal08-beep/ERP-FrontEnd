// Sin dependencias de Next: lo usan proxy.ts y el código del servidor

// Los mismos que reserva el backend al crear una empresa
export const RESERVED_SUBDOMAINS = [
  "admin",
  "api",
  "app",
  "www",
  "static",
  "mail",
  "webmail",
  "cpanel",
  "whm",
  "webdisk",
  "ftp",
  "autodiscover",
  "autoconfig",
  "cpcalendars",
  "cpcontacts",
];

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SLUG_MAX_LENGTH = 40;

export type HostContext =
  | { type: "admin" }
  | { type: "tenant"; slug: string }
  // Subdominio reservado o inválido: responde 404
  | { type: "blocked" };

export function resolveHostContext(host: string | null, baseDomain = "localhost"): HostContext {
  const hostname = (host ?? "").trim().toLowerCase().replace(/:\d+$/, "");
  const base = baseDomain.trim().toLowerCase();

  // Un host fuera del dominio base (localhost sin subdominio, el healthcheck por IP)
  // se queda en el admin, como funcionaba antes
  if (!hostname.endsWith(`.${base}`)) return { type: "admin" };

  const subdomain = hostname.slice(0, -(base.length + 1));
  if (subdomain === "admin") return { type: "admin" };
  if (RESERVED_SUBDOMAINS.includes(subdomain)) return { type: "blocked" };
  // También descarta varios niveles, como a.b.dominio
  if (subdomain.length > SLUG_MAX_LENGTH || !SLUG_PATTERN.test(subdomain)) {
    return { type: "blocked" };
  }
  return { type: "tenant", slug: subdomain };
}
