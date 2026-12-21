import type { IAddress } from "@/schemas/address.schema";

export type BranchRole = "store" | "dc" | "mixed";
export type BranchSupplyMode = "purchase" | "branch" | "mixed";
export type WeekDay = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface IBranchScheduleDay {
  day: WeekDay;
  closed: boolean;
  open: string | null;
  close: string | null;
}

/** Sucursal tal como la manda el back (GET /tenant/branches). */
export interface IBranch {
  id: string;
  name: string;
  code: string;
  address: IAddress | null;
  phone: string | null;
  email: string | null;
  responsibleUserId: string | null;
  schedule: IBranchScheduleDay[];
  expeditionZipCode: string | null;
  // Zona horaria (ej. America/Cancun); null = la de la empresa. Opcional por si el back aún no la manda
  timezone?: string | null;
  role: BranchRole;
  supplyMode: BranchSupplyMode;
  supplyBranchId: string | null;
  isMain: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  // Solo en el detalle
  deletable?: { allowed: boolean; reason: string | null };
}

/** Body de alta y edición. */
export interface BranchInput {
  name: string;
  code: string;
  address: IAddress;
  phone: string;
  email: string;
  responsibleUserId: string | null;
  schedule: { day: WeekDay; closed: boolean; open: string | null; close: string | null }[];
  expeditionZipCode: string;
  // null = la de la empresa
  timezone: string | null;
  role: BranchRole;
  supplyMode: BranchSupplyMode;
  supplyBranchId: string | null;
  isMain: boolean;
  active: boolean;
}

/** Usuario de la empresa para elegir (GET /tenant/users/options). */
export interface ITenantUserOption {
  id: string;
  name: string;
  email: string;
}

export const BRANCH_ROLES: { value: BranchRole; label: string; hint: string }[] = [
  { value: "store", label: "Punto de venta", hint: "Vende; no abastece a otras sucursales" },
  { value: "dc", label: "CEDIS", hint: "Compra y abastece a otras sucursales; no vende" },
  { value: "mixed", label: "Mixta", hint: "Vende y abastece a otras sucursales" },
];

export const BRANCH_SUPPLY_MODES: { value: BranchSupplyMode; label: string; hint: string }[] = [
  { value: "purchase", label: "Compra directa", hint: "Compra a sus proveedores" },
  { value: "branch", label: "Desde otra sucursal", hint: "Pide traspasos a un CEDIS o a una sucursal Mixta" },
  { value: "mixed", label: "Mixta", hint: "Del CEDIS, salvo los productos que se marquen como compra directa" },
];

export const branchRoleLabel = (role: BranchRole) => BRANCH_ROLES.find((item) => item.value === role)?.label ?? role;
export const branchSupplyLabel = (mode: BranchSupplyMode) => BRANCH_SUPPLY_MODES.find((item) => item.value === mode)?.label ?? mode;

/** Series de facturación que arma el código (prefijos de fábrica; la empresa podrá cambiarlos en su configuración). */
export const branchSeries = (code: string) => {
  const value = code.trim().toUpperCase();
  return value ? [`F${value}`, `N${value}`, `P${value}`] : [];
};
