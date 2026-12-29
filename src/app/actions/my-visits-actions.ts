"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { MileageInput, IVisit, IVisitDetail, IVisitPoint } from "@/lib/logistics/interface";

// Mis entregas (sección sales-driver de Ventas): el chofer solo alcanza sus visitas
const API = "/tenant/sales/my-visits";
const revalidate = { path: "/tenant/app/sales", type: "layout" } as const;
const one = (id: string) => `${API}/${pathId(id)}`;

export async function fetchMyVisits() {
  return runAction(() => apiRequest<IVisit[]>("GET", API));
}
export async function findMyVisit(id: string) {
  return runAction(() => apiRequest<IVisitDetail>("GET", one(id)));
}
export async function startMyVisit(id: string, body: { location: IVisitPoint | null }) {
  return runAction(() => apiRequest<IVisitDetail>("POST", `${one(id)}/start`, { body }), revalidate);
}
export async function finishMyVisit(id: string, body: { receivedByName: string; notes: string; location: IVisitPoint | null }) {
  return runAction(() => apiRequest<IVisitDetail>("POST", `${one(id)}/finish`, { body }), revalidate);
}
export async function failMyVisit(id: string, body: { reason: string; location: IVisitPoint | null }) {
  return runAction(() => apiRequest<IVisitDetail>("POST", `${one(id)}/fail`, { body }), revalidate);
}

export async function saveMyMileage(body: MileageInput) {
  return runAction(() => apiRequest<null>("PUT", `${API}/mileage`, { body }), revalidate);
}

// Fotos y firma: sin revalidar, para no cerrar lo que el chofer está capturando
export async function uploadVisitPhoto(id: string, formData: FormData) {
  const file = formData.get("photo") as File;
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IVisitDetail>("POST", `${one(id)}/photos`, { file: { data, contentType: file.type } }));
}
export async function removeVisitPhoto(id: string, photoId: string) {
  return runAction(() => apiRequest<IVisitDetail>("DELETE", `${one(id)}/photos/${pathId(photoId)}`));
}
export async function uploadVisitSignature(id: string, formData: FormData) {
  const file = formData.get("signature") as File;
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IVisitDetail>("PUT", `${one(id)}/signature`, { file: { data, contentType: file.type } }));
}
