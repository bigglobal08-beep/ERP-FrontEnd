"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ISatProductKey, ISatUnitKey } from "@/lib/sat/interface";

// Catálogos del SAT (base master, compartidos por todas las empresas). Solo lectura

export async function searchSatProductKeys(search: string) {
  return runAction(() => apiRequest<ISatProductKey[]>("GET", "/tenant/sat/product-keys", { query: { search } }));
}

export async function searchSatUnitKeys(search: string) {
  return runAction(() => apiRequest<ISatUnitKey[]>("GET", "/tenant/sat/unit-keys", { query: { search } }));
}

// Claves que más usan los productos / las unidades de la empresa (sugerencias antes de escribir)
export async function fetchUsedSatProductKeys() {
  return runAction(() => apiRequest<ISatProductKey[]>("GET", "/tenant/sat/product-keys/used"));
}

export async function fetchUsedSatUnitKeys() {
  return runAction(() => apiRequest<ISatUnitKey[]>("GET", "/tenant/sat/unit-keys/used"));
}

export async function findSatProductKey(key: string) {
  return runAction(() => apiRequest<ISatProductKey>("GET", `/tenant/sat/product-keys/${pathId(key)}`));
}

export async function findSatUnitKey(key: string) {
  return runAction(() => apiRequest<ISatUnitKey>("GET", `/tenant/sat/unit-keys/${pathId(key)}`));
}
