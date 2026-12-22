import type { IconName } from "lucide-react/dynamic";
import type { IPhone } from "@/lib/companies/interface";
import type { IEmployeeRef } from "./interface";

/**
 * Dispositivos de TI (/tenant/admin-employees/devices) y Directorio (/tenant/admin-employees/directory y
 * /tenant/me/directory). Las contraseñas nunca vienen en la lista ni en el detalle: solo en /credentials.
 */

export const DEVICE_TYPES = [
  "computer",
  "laptop",
  "printer",
  "server",
  "switch",
  "router",
  "ipPhone",
  "camera",
  "accessPoint",
  "cellphone",
  "television",
  "tablet",
  "other",
] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  computer: "Computadora",
  laptop: "Laptop",
  printer: "Impresora",
  server: "Servidor",
  switch: "Switch",
  router: "Router",
  ipPhone: "Teléfono IP",
  camera: "Cámara",
  accessPoint: "Access point",
  cellphone: "Celular",
  television: "Televisión",
  tablet: "Tablet",
  other: "Otro",
};

export const DEVICE_TYPE_ICONS: Record<DeviceType, IconName> = {
  computer: "monitor",
  laptop: "laptop",
  printer: "printer",
  server: "server",
  switch: "network",
  router: "router",
  ipPhone: "phone",
  camera: "cctv",
  accessPoint: "wifi",
  cellphone: "smartphone",
  television: "tv",
  tablet: "tablet",
  other: "box",
};

export const DEVICE_STATUSES = ["active", "inactive", "repair", "retired"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

export const DEVICE_STATUS_LABELS: Record<DeviceStatus, string> = {
  active: "Activo",
  inactive: "Inactivo",
  repair: "En reparación",
  retired: "Baja",
};

// Verde activo, gris inactivo, ámbar en reparación, rojo baja
export const DEVICE_STATUS_BADGE: Record<DeviceStatus, string> = {
  active: "badge-success",
  inactive: "badge-neutral",
  repair: "badge-warning",
  retired: "badge-error",
};

export const DEVICE_OS = ["windows10", "windows11", "windowsServer", "linux", "macos", "android", "ios", "other"] as const;
export type DeviceOs = (typeof DEVICE_OS)[number];

export const DEVICE_OS_LABELS: Record<DeviceOs, string> = {
  windows10: "Windows 10",
  windows11: "Windows 11",
  windowsServer: "Windows Server",
  linux: "Linux",
  macos: "macOS",
  android: "Android",
  ios: "iOS",
  other: "Otro",
};

/** Procesador, RAM, sistema operativo, ids y tarjeta de video: solo computadora, laptop o servidor. */
export const hasComputerSpecs = (type: DeviceType | null | undefined) =>
  type === "computer" || type === "laptop" || type === "server";
/** IMEI: solo celular o tablet. */
export const hasImei = (type: DeviceType | null | undefined) => type === "cellphone" || type === "tablet";

export interface IDeviceNetwork {
  description: string | null;
  mac: string | null;
  ip: string | null;
  hostname: string | null;
  gateway: string | null;
  dns: string[];
  vlan: string | null;
  port: string | null;
}

export interface IDeviceSpecs {
  brand: string;
  model: string;
  serialNumber: string | null;
  imei: string | null;
  value: number | null;
  processor: string | null;
  ram: string | null;
  storage: string | null;
  os: DeviceOs | null;
  osVersion: string | null;
  deviceId: string | null;
  productId: string | null;
  architecture: string | null;
  graphicCard: string | null;
  purchaseDate: string | null;
  warrantyExpiration: string | null;
  // Notas del estado físico
  condition: string | null;
}

export interface IExternalPerson {
  firstName: string;
  lastName: string;
  position: string;
  department: string;
  // Escuela o empresa
  company: string | null;
  phone: string | null;
  email: string | null;
}

/** Lo que el equipo aporta al Directorio. */
export interface IDeviceContact {
  phone: IPhone | null;
  extension: string | null;
  email: string | null;
}

// ---- Responsiva (4 firmas por asignación) ----

/**
 * deliveryReceiver = recibe el equipo · deliveryCompany = lo entrega por la empresa · returnReceiver = lo devuelve ·
 * returnCompany = lo recibe por la empresa. Las de devolución se firman cuando ya se recogió.
 */
export const WAIVER_SLOTS = ["deliveryReceiver", "deliveryCompany", "returnReceiver", "returnCompany"] as const;
export type WaiverSlot = (typeof WAIVER_SLOTS)[number];

export type WaiverStatus = "pendingDelivery" | "delivered" | "pendingReturn" | "complete";

export const WAIVER_STATUS_LABELS: Record<WaiverStatus, string> = {
  pendingDelivery: "Falta firmar la entrega",
  delivered: "Entregado",
  pendingReturn: "Falta firmar la devolución",
  complete: "Completa",
};

// Amarillo lo pendiente, verde lo firmado
export const WAIVER_STATUS_BADGE: Record<WaiverStatus, string> = {
  pendingDelivery: "badge-warning",
  delivered: "badge-success",
  pendingReturn: "badge-warning",
  complete: "badge-success",
};

export type WaiverChannel = "inPerson" | "portal";

export const WAIVER_CHANNEL_LABELS: Record<WaiverChannel, string> = {
  inPerson: "En persona",
  portal: "Desde el portal",
};

export interface IWaiverSignature {
  slot: WaiverSlot;
  label: string;
  stage: "delivery" | "return";
  role: "receiver" | "company";
  // Quién debe firmar. null = falta elegir quién firma por la empresa
  expected: { employeeId: string | null; name: string } | null;
  // employeeId null = persona externa
  signedBy: { employeeId: string | null; name: string } | null;
  signedAt: string | null;
  channel: WaiverChannel | null;
  // Ya se puede firmar (la devolución, solo cuando ya se recogió)
  open: boolean;
}

export interface IWaiver {
  status: WaiverStatus;
  // Siempre 4, en el orden de WAIVER_SLOTS
  signatures: IWaiverSignature[];
  hasDeliveryDocument: boolean;
  hasCompleteDocument: boolean;
}

/** Firma en persona. signerId: solo en las de la empresa, si firma otro. signature: PNG en base64 sin el prefijo. */
export interface SignWaiverInput {
  signerId?: string;
  secret?: string;
  signature?: string;
}

/** Responsiva que me toca firmar en el portal (GET /tenant/me/device-waivers/to-sign). */
export interface IMyWaiver {
  assignmentId: string;
  device: { id: string; name: string; type: string; brand: string; model: string; serialNumber: string | null };
  receiver: string;
  assignedAt: string;
  returnedAt: string | null;
  status: WaiverStatus;
  toSign: { slot: WaiverSlot; label: string }[];
}

export const isWaiverSlot = (value: string): value is WaiverSlot => (WAIVER_SLOTS as readonly string[]).includes(value);

export interface IDeviceAssignment {
  id: string;
  employee: IEmployeeRef | null;
  externalPerson: IExternalPerson | null;
  branchId: string | null;
  department: { id: string; name: string } | null;
  location: string | null;
  contact: IDeviceContact;
  accountEmail: string | null;
  hasEmailPassword: boolean;
  hasPin: boolean;
  assignedAt: string;
  // null = es la actual
  returnedAt: string | null;
  // Quién firma la responsiva por la empresa. Opcionales por si el back aún no los manda
  companySigner?: IEmployeeRef | null;
  waiver?: IWaiver;
}

export interface IDevice {
  id: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  network: IDeviceNetwork[];
  specs: IDeviceSpecs;
  credentials: { adminUser: string | null; user: string | null; hasAdminPassword: boolean; hasUserPassword: boolean };
  notes: string | null;
  current: IDeviceAssignment | null;
  createdAt: string;
  updatedAt: string;
}

/** Detalle: con el historial, de la más reciente a la más vieja (incluida la actual). */
export interface IDeviceDetail extends IDevice {
  history: IDeviceAssignment[];
}

/** Contraseñas descifradas (POST /devices/:id/credentials). Solo viven mientras el modal está abierto. */
export interface IDeviceCredentials {
  adminUser: string | null;
  adminPassword: string | null;
  user: string | null;
  userPassword: string | null;
  assignment: { accountEmail: string | null; emailPassword: string | null; pin: string | null } | null;
}

export interface IDeviceFilters {
  search?: string;
  type?: DeviceType;
  status?: DeviceStatus;
  assigned?: boolean;
  employeeId?: string;
  departmentId?: string;
  branchId?: string;
}

/** Contraseñas: texto = nueva, null = borrarla, sin el campo = igual. */
export interface DeviceCredentialsInput {
  adminUser?: string | null;
  adminPassword?: string | null;
  user?: string | null;
  userPassword?: string | null;
}

export interface CreateDeviceInput {
  name: string;
  type: DeviceType;
  status?: DeviceStatus;
  network?: IDeviceNetwork[];
  specs: Partial<IDeviceSpecs> & { brand: string; model: string };
  credentials?: DeviceCredentialsInput;
  notes?: string | null;
}

export type UpdateDeviceInput = Partial<Omit<CreateDeviceInput, "specs">> & { specs?: Partial<IDeviceSpecs> };

export interface AssignDeviceInput {
  employeeId?: string | null;
  externalPerson?: IExternalPerson | null;
  branchId?: string | null;
  departmentId?: string | null;
  location?: string | null;
  contact?: Partial<IDeviceContact>;
  accountEmail?: string | null;
  emailPassword?: string | null;
  pin?: string | null;
  assignedAt?: string | null;
  // Sin el campo, el back pone al empleado ligado al usuario que asigna; null = sin firmante
  companySignerId?: string | null;
}

export type UpdateAssignmentInput = Partial<Omit<AssignDeviceInput, "employeeId" | "assignedAt" | "externalPerson">> & {
  externalPerson?: Partial<IExternalPerson>;
};

export interface ReturnDeviceInput {
  returnedAt?: string | null;
  status?: DeviceStatus;
}

/** Nombre de quien tiene la asignación (empleado o persona externa). */
export const assigneeName = (assignment: Pick<IDeviceAssignment, "employee" | "externalPerson">) =>
  assignment.employee?.name ??
  (assignment.externalPerson
    ? `${assignment.externalPerson.firstName} ${assignment.externalPerson.lastName}`.trim()
    : "Sin persona");

// ---- Directorio ----

export interface IDirectoryEntry {
  id: string;
  employeeNumber: number;
  name: string;
  department: { id: string; name: string } | null;
  position: { id: string; name: string } | null;
  branchId: string | null;
  phones: IPhone[];
  extensions: string[];
  emails: string[];
}

export interface IDirectoryFilters {
  search?: string;
  departmentId?: string;
  branchId?: string;
  withContact?: boolean;
}

/** Enlace de WhatsApp con el número en E.164 sin el "+". */
export const whatsappHref = (phone: IPhone) => `https://wa.me/${phone.e164Number.replace(/\D/g, "")}`;
