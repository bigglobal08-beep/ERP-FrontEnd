"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type {
  CompanyModuleChildInput,
  CompanyModuleInput,
  ICompanyModule,
} from "@/lib/companyModules/interface";

const revalidate = { path: "/app/companyModules" };

export async function fetchCompanyModules() {
  return runAction(() => apiRequest<ICompanyModule[]>("GET", "/admin/company-modules"));
}

export async function createCompanyModule(data: CompanyModuleInput) {
  return runAction(
    () =>
      apiRequest<ICompanyModule>("POST", "/admin/company-modules", {
        body: {
          key: data.key,
          span: data.span,
          className: data.className,
          href: data.href,
          defaultActiveKey: data.defaultActiveKey,
          eventKey: data.eventKey,
          order: data.order,
          active: data.active,
        },
      }),
    revalidate,
  );
}

export async function updateCompanyModule(id: string, data: CompanyModuleInput) {
  return runAction(
    () =>
      apiRequest<ICompanyModule>("PATCH", `/admin/company-modules/${pathId(id)}`, {
        body: {
          span: data.span,
          className: data.className,
          href: data.href,
          defaultActiveKey: data.defaultActiveKey,
          eventKey: data.eventKey,
          order: data.order,
          active: data.active,
        },
      }),
    revalidate,
  );
}

export async function deleteCompanyModule(id: string) {
  return runAction(
    () => apiRequest<unknown>("DELETE", `/admin/company-modules/${pathId(id)}`),
    revalidate,
  );
}

export async function addCompanyModuleChild(id: string, child: CompanyModuleChildInput) {
  return runAction(
    () =>
      apiRequest<ICompanyModule>("POST", `/admin/company-modules/${pathId(id)}/children`, {
        body: { children: [child] },
      }),
    revalidate,
  );
}

export async function updateCompanyModuleChild(
  id: string,
  childId: string,
  child: CompanyModuleChildInput,
) {
  return runAction(
    () =>
      apiRequest<ICompanyModule>(
        "PATCH",
        `/admin/company-modules/${pathId(id)}/children/${pathId(childId)}`,
        { body: child },
      ),
    revalidate,
  );
}

/** 409 si alguna empresa tiene el submenú (dataExtra.companies): no se elimina, igual que un módulo. */
export async function deleteCompanyModuleChild(id: string, childId: string) {
  return runAction(
    () => apiRequest<ICompanyModule>("DELETE", `/admin/company-modules/${pathId(id)}/children/${pathId(childId)}`),
    revalidate,
  );
}

/** ids: todos los submenús del módulo, una vez cada uno, en el orden nuevo. 400 si ya no coinciden. */
export async function reorderCompanyModuleChildren(id: string, ids: string[]) {
  return runAction(
    () => apiRequest<ICompanyModule>("PUT", `/admin/company-modules/${pathId(id)}/children/order`, { body: { ids } }),
    revalidate,
  );
}
