import { headers } from "next/headers";
import { cache } from "react";
import { resolveHostContext } from "./tenantHost";

// El contexto siempre sale del host de la petición, nunca de un dato del navegador
export const getHostContext = cache(async () =>
  resolveHostContext((await headers()).get("host"), process.env.BASE_DOMAIN),
);
