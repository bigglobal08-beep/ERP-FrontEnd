// Etapas que piden atención en cada lista de documentos: su pestaña pone el filtro de la lista y lleva un número.
// La clave de la lista y las de las etapas son las del back (helpers/stage-counts.ts). Una lista nueva se agrega en los dos.
export interface IStage {
  key: string;
  label: string;
  /** Filtro de la URL que pone la pestaña (el mismo del menú Filtros). */
  params: Record<string, string>;
}

const stage = (key: string, label: string, params: Record<string, string>): IStage => ({ key, label, params });
const byStatus = (options: [status: string, label: string][]): IStage[] => options.map(([status, label]) => stage(status, label, { status }));
const QUARANTINE: IStage[] = [stage("quarantine", "Por inspeccionar", { inspection: "pending" })];

export const STAGES = {
  "sale-quotations": byStatus([
    ["draft", "Borradores"],
    ["sent", "Enviadas"],
    ["expired", "Vencidas"],
  ]),
  "sale-orders": [
    stage("pending", "Por entregar", { delivery: "pending" }),
    stage("overdue", "Atrasados", { delivery: "overdue" }),
    stage("backorder", "Con backorder", { delivery: "backorder" }),
    stage("partial_invoiced", "Facturados parcial", { status: "partial_invoiced" }),
  ],
  "sale-returns": QUARANTINE,
  "purchase-quotations": byStatus([
    ["draft", "Borradores"],
    ["sent", "Enviadas"],
  ]),
  "purchase-orders": byStatus([
    ["pending", "Por recibir"],
    ["overdue", "Atrasadas"],
    ["partial", "Recibidas parcial"],
  ]),
  "purchase-receipts": QUARANTINE,
  "inventory-documents": byStatus([
    ["draft", "Borradores"],
    ["confirmed", "Confirmados"],
    ["pending", "Por autorizar"],
    ["in_transit", "En tránsito"],
  ]),
  "customer-invoices": [
    ...byStatus([
      ["draft", "Borradores"],
      ["confirmed", "Por timbrar"],
      ["cancelling", "En cancelación"],
    ]),
    stage("overdue", "Vencidas", { payment: "overdue" }),
  ],
  "customer-credit-notes": byStatus([
    ["draft", "Borradores"],
    ["confirmed", "Por timbrar"],
    ["cancelling", "En cancelación"],
  ]),
  "customer-advances": byStatus([
    ["draft", "Borradores"],
    ["confirmed", "Por timbrar"],
    ["cancelling", "En cancelación"],
  ]),
  "customer-payments": [stage("rep", "Complemento por timbrar", { rep: "pending" })],
  "supplier-invoices": [...byStatus([["draft", "Borradores"]]), stage("overdue", "Vencidas", { payment: "overdue" })],
  "supplier-credit-notes": byStatus([["draft", "Borradores"]]),
  "supplier-payments": [
    ...byStatus([
      ["scheduled", "Programados"],
      ["authorized", "Autorizados"],
    ]),
    stage("rep", "Sin complemento", { rep: "missing" }),
  ],
  "fleet-trips": byStatus([
    ["draft", "Borradores"],
    ["confirmed", "Confirmados"],
    ["in_route", "En ruta"],
  ]),
  "fleet-waybills": byStatus([
    ["stamping", "Timbrando"],
    ["failed", "Con error"],
  ]),
} satisfies Record<string, IStage[]>;

export type StageList = keyof typeof STAGES;
/** Cuántos hay por etapa; undefined = no se pudieron contar (las pestañas salen sin número). */
export type StageCounts = Record<string, number> | undefined;
