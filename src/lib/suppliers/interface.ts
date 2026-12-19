import type { ICreditChange } from "@/components/ui/history/CreditHistory";
import type { IClientContact } from "@/lib/clients/interface";
import type { IAddress } from "@/schemas/address.schema";

export type SupplierOrigin = "national" | "foreign";
export type SupplierCurrency = "MXN" | "USD";

export const SUPPLIER_ORIGINS: { value: SupplierOrigin; label: string }[] = [
  { value: "national", label: "Nacional" },
  { value: "foreign", label: "Extranjero" },
];
export const SUPPLIER_CURRENCIES: { value: SupplierCurrency; label: string }[] = [
  { value: "MXN", label: "MXN · Peso mexicano" },
  { value: "USD", label: "USD · Dólar estadounidense" },
];
export const FOREIGN_RFC = "XEXX010101000";

export interface ISupplierFiscal {
  rfc: string | null;
  businessName: string | null;
  taxRegime: string | null;
  zipCode: string | null;
}

export interface ISupplierBankAccount {
  id: string;
  bank: string;
  accountNumber: string | null;
  clabe: string | null;
  holder: string;
  currency: SupplierCurrency;
  swift: string | null;
  principal: boolean;
}

/**
 * Condición de pago (pronto pago): si se le paga dentro de `days` días desde la fecha de su factura, el proveedor
 * descuenta `discount` % sobre el subtotal (los impuestos bajan en proporción).
 */
export interface ISupplierPaymentTerm {
  id: string;
  name: string;
  days: number;
  discount: number;
  minimumAmount: number | null;
  validFrom: string | null;
  validTo: string | null;
  paymentForm: string | null;
  notes: string | null;
}

/**
 * Presupuesto del pronto pago (el back lo calcula): por condición, hasta qué día pagar, si aplica y cuánto se ahorra.
 * Fecha base: la de confirmación en la orden de compra y la de la factura en Cuentas por pagar.
 */
export interface IPaymentPlanRow {
  termId: string;
  name: string;
  days: number;
  discount: number;
  minimumAmount: number | null;
  paymentForm: string | null;
  payBy: string;
  applies: boolean;
  reason: string | null;
  discountAmount: number;
  taxDiscount: number;
  totalToPay: number;
}
export interface IPaymentPlan {
  baseDate: string;
  subtotal: number;
  taxTotal: number;
  total: number;
  rows: IPaymentPlanRow[];
}

/** Cambio de cuentas bancarias (solo lectura; before/after enmascarados por el back). */
export interface ISupplierBankChange {
  id: string;
  date: string;
  userId: string | null;
  userName: string;
  action: "added" | "changed" | "removed";
  accountId: string;
  before: string | null;
  after: string | null;
  reason: string;
}

export interface ISupplier {
  id: string;
  code: string;
  name: string;
  tradeName: string | null;
  activity: string | null;
  tags: string[];
  phone: string | null;
  email: string | null;
  address: IAddress | null;
  origin: SupplierOrigin;
  currency: SupplierCurrency;
  foreignTaxId: string | null;
  fiscal: ISupplierFiscal | null;
  billingEmails: string[];
  creditDays: number;
  creditLimit: number | null;
  paymentForm: string | null;
  paymentMethod: string | null;
  creditHistory: ICreditChange[];
  // Comprador asignado (usuario de la empresa) y su nombre
  buyerId: string | null;
  buyerName: string | null;
  paymentTerms: ISupplierPaymentTerm[];
  leadTimeDays: number | null;
  minimumOrder: number | null;
  bankAccounts: ISupplierBankAccount[];
  bankHistory: ISupplierBankChange[];
  contacts: IClientContact[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierInput {
  code: string | null;
  name: string;
  tradeName: string | null;
  activity: string | null;
  tags: string[];
  phone: string | null;
  email: string | null;
  address: IAddress | null;
  origin: SupplierOrigin;
  currency: SupplierCurrency;
  foreignTaxId: string | null;
  fiscal: ISupplierFiscal;
  billingEmails: string[];
  creditDays: number;
  creditLimit: number | null;
  paymentForm: string | null;
  paymentMethod: string | null;
  buyerId: string | null;
  paymentTerms: (Partial<Pick<ISupplierPaymentTerm, "id">> & Omit<ISupplierPaymentTerm, "id">)[];
  leadTimeDays: number | null;
  minimumOrder: number | null;
  bankAccounts: (Partial<Pick<ISupplierBankAccount, "id">> & Omit<ISupplierBankAccount, "id">)[];
  contacts: (Partial<Pick<IClientContact, "id">> & Omit<IClientContact, "id">)[];
  active?: boolean;
  // Obligatorios al editar si cambian el crédito o las cuentas bancarias
  creditChangeReason?: string;
  bankChangeReason?: string;
}

export interface SupplierLabels {
  activities: string[];
  tags: string[];
}

export type SupplierTarget = { ids: string[] } | { filters: Record<string, unknown>; expected: number };

export interface ISupplierBlocked {
  id: string;
  name: string;
  code: string;
  reason: string;
}

/** "30 días · $50,000.00" o "Contado". */
export function supplierCreditLabel(supplier: Pick<ISupplier, "creditDays" | "creditLimit" | "currency">): string {
  if (!supplier.creditDays) return "Contado";
  const limit =
    supplier.creditLimit == null
      ? "sin límite"
      : new Intl.NumberFormat("es-MX", { style: "currency", currency: supplier.currency }).format(supplier.creditLimit);
  return `${supplier.creditDays} días · ${limit}`;
}

/** Cuenta enmascarada para mostrar: "BBVA · CLABE ···· 3211". */
export const bankAccountLabel = (account: Pick<ISupplierBankAccount, "bank" | "clabe" | "accountNumber">) =>
  [account.bank, account.clabe ? `CLABE ···· ${account.clabe.slice(-4)}` : account.accountNumber ? `Cuenta ···· ${account.accountNumber.slice(-4)}` : null]
    .filter(Boolean)
    .join(" · ");

/** CLABE: 18 dígitos y dígito verificador (mismo cálculo que el back, helpers/clabe.ts). */
export function isValidClabe(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  const weights = [3, 7, 1];
  let sum = 0;
  for (let index = 0; index < 17; index += 1) sum += (Number(clabe[index]) * weights[index % 3]) % 10;
  return (10 - (sum % 10)) % 10 === Number(clabe[17]);
}
