import type { ICompanyModuleAssigned } from "@/lib/companyModules/interface";
import type { IDocAccess } from "./types";

/** Submenús del menú del usuario (ya vienen filtrados por lo contratado y por su permiso de leer) y si es el dueño. */
export function docAccessOf(
  modules: ICompanyModuleAssigned[],
  owner: boolean,
): IDocAccess {
  const hrefs = modules
    .flatMap((module) => [
      module.href,
      ...(module.children ?? []).map((child) => child.href),
    ])
    .filter((href): href is string => !!href);
  return {
    hrefs: [
      ...new Set(
        hrefs.map((href) => href.split(/[?#]/)[0].replace(/\/+$/, "")),
      ),
    ],
    owner,
  };
}
