// Configuración de SW sapien (PAC) con la que GI Administración timbra las facturas de sus servicios.
// Mismo modelo que el back (IBillingSettings): los secretos nunca llegan al front.

import type { ActionResponse } from "@/lib/definitions";

export type SwEnvironment = "test" | "production";

// Proveedor de timbrado (PAC). Primera versión: solo SW sapien; los demás se agregan aquí y en el back
export type BillingProvider = "sw-sapien";

export const BILLING_PROVIDERS: { value: BillingProvider; label: string }[] = [
  { value: "sw-sapien", label: "SW sapien" },
];

export const SW_ENVIRONMENTS: { value: SwEnvironment; label: string; url: string }[] = [
  { value: "test", label: "Pruebas", url: "https://services.test.sw.com.mx" },
  { value: "production", label: "Producción", url: "https://services.sw.com.mx" },
];

export const swEnvironmentUrl = (environment: SwEnvironment) =>
  SW_ENVIRONMENTS.find((env) => env.value === environment)?.url ?? "";

export interface IBillingIssuer {
  rfc: string;
  businessName: string;
  taxRegime: string;
  // Código postal del lugar de expedición
  zipCode: string;
  series: string;
  nextFolio: number;
}

// CSD cargado en la cuenta de SW: el ERP no guarda la llave privada, solo estos datos
export interface IBillingCsd {
  certificateNumber: string;
  rfc: string;
  validFrom: string | null;
  validUntil: string | null;
  uploadedAt: string;
}

export interface ISwSapienSettings {
  provider: BillingProvider;
  environment: SwEnvironment;
  user: string;
  // true si ya hay contraseña guardada; la contraseña nunca viaja al front
  hasPassword: boolean;
  issuer: IBillingIssuer;
  csd: IBillingCsd | null;
  sendEmailToCustomer: boolean;
  updatedAt: string;
}

// Body de PUT /admin/settings/billing. password vacío = conservar la guardada
export interface SaveBillingInput {
  provider: BillingProvider;
  environment: SwEnvironment;
  user: string;
  password: string;
  issuer: IBillingIssuer;
  sendEmailToCustomer: boolean;
}

// Factura de prueba timbrada (solo ambiente de Pruebas)
export interface ICfdiStamped {
  uuid: string;
  series: string;
  folio: string;
  environment: SwEnvironment;
  totals: { subtotal: string; iva: string; total: string };
  stampedAt: string | null;
  xml: string;
}

// Cancelación (catálogo del SAT). 01 exige el UUID de la factura que sustituye
export type CancelMotive = "01" | "02" | "03" | "04";

export const CANCEL_MOTIVES: { value: CancelMotive; label: string }[] = [
  { value: "01", label: "01 · Comprobante emitido con errores con relación" },
  { value: "02", label: "02 · Comprobante emitido con errores sin relación" },
  { value: "03", label: "03 · No se llevó a cabo la operación" },
  { value: "04", label: "04 · Operación nominativa relacionada en una factura global" },
];

// active: vigente | cancellation_requested: el SAT recibió la solicitud | cancelled: cancelada
export type CfdiStatus = "active" | "cancellation_requested" | "cancelled";

export interface ICfdiSummary {
  uuid: string;
  kind: "test";
  environment: SwEnvironment;
  series: string;
  folio: string;
  receiver: { rfc: string; name: string };
  total: string;
  status: CfdiStatus;
  stampedAt: string | null;
  cancellation: {
    motive: CancelMotive;
    substitution: string | null;
    satCode: string;
    requestedBy: string;
    requestedAt: string;
  } | null;
}

export interface CancelCfdiInput {
  motive: CancelMotive;
  substitution?: string;
}

// Server actions de cada lugar donde se configura la facturación (GI, una empresa desde el admin o el dueño).
// La página las pasa ya ligadas a su empresa, así el componente no sabe a qué API llama.
export interface BillingActions {
  save: (input: SaveBillingInput) => Promise<ActionResponse<ISwSapienSettings>>;
  test: () => Promise<ActionResponse<unknown>>;
  uploadCsd: (formData: FormData) => Promise<ActionResponse<ISwSapienSettings>>;
  // Timbra una factura de prueba con lo guardado (gasta 1 timbre de prueba)
  testStamp: () => Promise<ActionResponse<ICfdiStamped>>;
  listCfdis: () => Promise<ActionResponse<ICfdiSummary[]>>;
  cancelCfdi: (uuid: string, input: CancelCfdiInput) => Promise<ActionResponse<ICfdiSummary>>;
}
