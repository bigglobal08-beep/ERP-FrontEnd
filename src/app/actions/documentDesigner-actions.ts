"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { DocumentContent, DocumentSource, IAvailableDocument, IDesignedDocument, IDocumentGroup } from "@/lib/documentDesigner/interface";

const API = "/tenant/settings/document-templates";
const revalidate = { path: "/tenant/app/settings/document-formats", type: "page" } as const;

export async function fetchDesignedDocuments() {
  return runAction(() => apiRequest<IDocumentGroup[]>("GET", API));
}

export async function createDesignedDocument(source: DocumentSource, body: DocumentContent) {
  return runAction(() => apiRequest<IDesignedDocument>("POST", API, { body: { source, ...body } }), revalidate);
}

export async function updateDesignedDocument(id: string, body: Partial<DocumentContent> & { active?: boolean }) {
  return runAction(() => apiRequest<IDesignedDocument>("PATCH", `${API}/${encodeURIComponent(id)}`, { body: { ...body } }), revalidate);
}

/** id null = ninguno. */
export async function setDefaultDesignedDocument(source: DocumentSource, id: string | null) {
  return runAction(() => apiRequest<unknown>("PUT", `${API}/default`, { body: { source, id } }), revalidate);
}

/** Documentos que se pueden generar desde una ficha. */
export async function fetchAvailableDocuments(source: DocumentSource) {
  return runAction(() => apiRequest<IAvailableDocument[]>("GET", `/tenant/documents/templates/${source}`));
}
