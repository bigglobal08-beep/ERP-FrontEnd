import type { IAddress } from "@/schemas/address.schema";
import type { IFiscal } from "@/schemas/fiscal.schema";

/** Contacto del cliente (uno solo es el principal). */
export interface IClientContact {
  id: string;
  name: string;
  position: string | null;
  phone: string | null;
  email: string | null;
  principal: boolean;
}

/** Domicilio de entrega (uno solo es el de por defecto). */
export interface IClientDeliveryAddress {
  id: string;
  alias: string;
  address: IAddress;
  receiver: string | null;
  phone: string | null;
  isDefault: boolean;
}

export type { ICreditChange as IClientCreditChange } from "@/components/ui/history/CreditHistory";
import type { ICreditChange } from "@/components/ui/history/CreditHistory";

/** Cliente como lo regresa el API (los campos ocultos por permiso llegan vacíos). */
export interface IClient {
  id: string;
  code: string;
  name: string;
  tradeName: string | null;
  activity: string | null;
  tags: string[];
  phone: string | null;
  email: string | null;
  address: IAddress | null;
  fiscal: IFiscal | null;
  billingEmails: string[];
  /** Retenciones que hace el cliente (se agregan a los renglones de sus pedidos). */
  withholdingTaxIds: string[];
  priceList: string | null;
  salespersonId: string | null;
  salespersonName: string | null;
  // Forma de envío preferida (Configuración de Ventas)
  shippingMethodId?: string | null;
  creditDays: number;
  creditLimit: number | null;
  // Lo pone el back al pasar los días de crédito de 0 a más; cambiar los días no lo mueve
  creditStartDate: string | null;
  promissoryNote: number | null;
  // El más reciente primero
  creditHistory: ICreditChange[];
  paymentForm: string | null;
  paymentMethod: string | null;
  contacts: IClientContact[];
  deliveryAddresses: IClientDeliveryAddress[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Body del alta y la edición. */
export interface ClientInput {
  code: string | null;
  name: string;
  tradeName: string | null;
  activity: string | null;
  tags: string[];
  phone: string | null;
  email: string | null;
  address: IAddress | null;
  fiscal: IFiscal;
  billingEmails: string[];
  withholdingTaxIds?: string[];
  priceList: string | null;
  salespersonId: string | null;
  shippingMethodId: string | null;
  creditDays: number;
  creditLimit: number | null;
  promissoryNote: number | null;
  paymentForm: string | null;
  paymentMethod: string | null;
  contacts: (Partial<Pick<IClientContact, "id">> & Omit<IClientContact, "id">)[];
  deliveryAddresses: (Partial<Pick<IClientDeliveryAddress, "id">> & Omit<IClientDeliveryAddress, "id">)[];
  active?: boolean;
  // Obligatorio al editar si cambian los días o el límite de crédito
  creditChangeReason?: string;
}

/** Sugerencias del formulario. */
export interface ClientLabels {
  activities: string[];
  tags: string[];
  priceLists: string[];
}

export type ClientTarget = { ids: string[] } | { filters: Record<string, unknown>; expected: number };

/** Cliente que no se pudo eliminar (el motivo lo da el back). */
export interface IClientBlocked {
  id: string;
  name: string;
  code: string;
  reason: string;
}

/** "30 días · $50,000.00" o "Contado". */
export function creditLabel(client: Pick<IClient, "creditDays" | "creditLimit">): string {
  if (!client.creditDays) return "Contado";
  const limit = client.creditLimit == null ? "sin límite" : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(client.creditLimit);
  return `${client.creditDays} días · ${limit}`;
}
