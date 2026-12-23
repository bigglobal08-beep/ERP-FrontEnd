"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { StageCounts, StageList } from "@/lib/documents/stages";

/** Cuántos documentos hay en cada etapa de una lista, en mis almacenes. Si falla, la lista sale sin números. */
export async function fetchStageCounts(list: StageList | "inventory-tabs", branchId?: string): Promise<StageCounts> {
  const res = await runAction(() => apiRequest<Record<string, number>>("GET", `/tenant/documents/stage-counts/${list}`, { query: { branchId } }));
  return res.success ? res.data : undefined;
}
