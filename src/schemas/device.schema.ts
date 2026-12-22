import { z } from "zod";
import {
  DEVICE_OS,
  DEVICE_STATUSES,
  DEVICE_TYPES,
  hasComputerSpecs,
  hasImei,
  type AssignDeviceInput,
  type CreateDeviceInput,
  type DeviceType,
  type IDevice,
  type IDeviceAssignment,
  type IDeviceNetwork,
  type IDeviceSpecs,
  type UpdateAssignmentInput,
  type UpdateDeviceInput,
} from "@/lib/adminEmployees/devices";
import type { IPhone } from "@/lib/companies/interface";
import { checkPhone, phoneText, toPhone } from "./employee.schema";

// Mismos topes que el validador del back (devices.validator.ts)
const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);
const optionalEmail = z
  .string()
  .trim()
  .max(120, "Máximo 120 caracteres")
  .refine((value) => value === "" || z.email().safeParse(value).success, "Ingresa un correo válido");
const orNull = (value: string) => value.trim() || null;

/**
 * Contraseña guardada en el back (cifrada; nunca llega aquí): keep = no se manda, set = se manda la nueva,
 * remove = se manda null. Sin una guardada, lo que se escriba es la nueva.
 */
export const SECRET_MODES = ["keep", "set", "remove"] as const;
export type SecretMode = (typeof SECRET_MODES)[number];
const secret = (max: number) => z.string().max(max, `Máximo ${max} caracteres`);

/** Lo que se manda de una contraseña: texto = nueva, null = quitarla, undefined = sin cambio (no se manda). */
export function secretValue(value: string, mode: SecretMode, saved: boolean): string | null | undefined {
  if (saved && mode === "remove") return null;
  if (!saved || mode === "set") return value ? value : undefined;
  return undefined;
}

/** Con una guardada y "Cambiar", la nueva no puede ir vacía. */
const checkSecret = (ctx: z.RefinementCtx, path: (string | number)[], value: string, mode: SecretMode, saved: boolean) => {
  if (saved && mode === "set" && !value)
    ctx.addIssue({ code: "custom", path, message: "Escribe la contraseña nueva o cancela el cambio" });
};

// ---- Dispositivo ----

const networkSchema = z.object({
  description: text(100),
  mac: text(40),
  ip: text(60),
  hostname: text(100),
  gateway: text(60),
  dns: z.array(z.string().trim().max(60, "Máximo 60 caracteres")).max(10, "Máximo 10 DNS"),
  vlan: text(20),
  port: text(20),
});

export const deviceSchema = (saved: { adminPassword: boolean; userPassword: boolean }) =>
  z
    .object({
      name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(120, "Máximo 120 caracteres"),
      type: z.union([z.enum(DEVICE_TYPES), z.literal("")]).refine((value) => value !== "", "Elige el tipo"),
      status: z.enum(DEVICE_STATUSES),
      notes: text(1000),
      specs: z.object({
        brand: z.string().trim().min(1, "La marca es obligatoria").max(80, "Máximo 80 caracteres"),
        model: z.string().trim().min(1, "El modelo es obligatorio").max(80, "Máximo 80 caracteres"),
        serialNumber: text(80),
        imei: text(30),
        value: z.number().min(0, "El valor no puede ser negativo").max(100_000_000, "Máximo 100,000,000").nullable(),
        processor: text(100),
        ram: text(40),
        storage: text(60),
        os: z.union([z.enum(DEVICE_OS), z.literal("")]),
        osVersion: text(60),
        deviceId: text(100),
        productId: text(100),
        architecture: text(40),
        graphicCard: text(100),
        purchaseDate: z.string().nullable(),
        warrantyExpiration: z.string().nullable(),
        condition: text(500),
      }),
      network: z.array(networkSchema).max(20, "Máximo 20 interfaces"),
      credentials: z.object({
        adminUser: text(100),
        adminPassword: secret(200),
        adminPasswordMode: z.enum(SECRET_MODES),
        user: text(100),
        userPassword: secret(200),
        userPasswordMode: z.enum(SECRET_MODES),
      }),
    })
    .superRefine((value, ctx) => {
      const { credentials } = value;
      checkSecret(
        ctx,
        ["credentials", "adminPassword"],
        credentials.adminPassword,
        credentials.adminPasswordMode,
        saved.adminPassword,
      );
      checkSecret(
        ctx,
        ["credentials", "userPassword"],
        credentials.userPassword,
        credentials.userPasswordMode,
        saved.userPassword,
      );
    });

export type DeviceSchemaInput = z.input<ReturnType<typeof deviceSchema>>;
export type DeviceSchemaType = z.output<ReturnType<typeof deviceSchema>>;

export const newNetwork = (): DeviceSchemaInput["network"][number] => ({
  description: "",
  mac: "",
  ip: "",
  hostname: "",
  gateway: "",
  dns: [],
  vlan: "",
  port: "",
});

export const toDeviceValues = (device?: IDevice): DeviceSchemaInput => {
  const specs = device?.specs;
  return {
    name: device?.name ?? "",
    type: device?.type ?? "",
    status: device?.status ?? "active",
    notes: device?.notes ?? "",
    specs: {
      brand: specs?.brand ?? "",
      model: specs?.model ?? "",
      serialNumber: specs?.serialNumber ?? "",
      imei: specs?.imei ?? "",
      value: specs?.value ?? null,
      processor: specs?.processor ?? "",
      ram: specs?.ram ?? "",
      storage: specs?.storage ?? "",
      os: specs?.os ?? "",
      osVersion: specs?.osVersion ?? "",
      deviceId: specs?.deviceId ?? "",
      productId: specs?.productId ?? "",
      architecture: specs?.architecture ?? "",
      graphicCard: specs?.graphicCard ?? "",
      purchaseDate: specs?.purchaseDate ?? null,
      warrantyExpiration: specs?.warrantyExpiration ?? null,
      condition: specs?.condition ?? "",
    },
    network: (device?.network ?? []).map((item) => ({
      description: item.description ?? "",
      mac: item.mac ?? "",
      ip: item.ip ?? "",
      hostname: item.hostname ?? "",
      gateway: item.gateway ?? "",
      dns: item.dns ?? [],
      vlan: item.vlan ?? "",
      port: item.port ?? "",
    })),
    credentials: {
      adminUser: device?.credentials.adminUser ?? "",
      adminPassword: "",
      adminPasswordMode: "keep",
      user: device?.credentials.user ?? "",
      userPassword: "",
      userPasswordMode: "keep",
    },
  };
};

/** Especificaciones a mandar: las que no aplican al tipo van vacías (no se ven en el formulario). */
function toSpecs(values: DeviceSchemaType["specs"], type: DeviceType): IDeviceSpecs {
  const computer = hasComputerSpecs(type);
  const onlyComputer = (value: string) => (computer ? orNull(value) : null);
  return {
    brand: values.brand.trim(),
    model: values.model.trim(),
    serialNumber: orNull(values.serialNumber),
    imei: hasImei(type) ? orNull(values.imei) : null,
    value: values.value,
    processor: onlyComputer(values.processor),
    ram: onlyComputer(values.ram),
    storage: onlyComputer(values.storage),
    os: computer && values.os ? values.os : null,
    osVersion: onlyComputer(values.osVersion),
    deviceId: onlyComputer(values.deviceId),
    productId: onlyComputer(values.productId),
    architecture: onlyComputer(values.architecture),
    graphicCard: onlyComputer(values.graphicCard),
    purchaseDate: values.purchaseDate || null,
    warrantyExpiration: values.warrantyExpiration || null,
    condition: orNull(values.condition),
  };
}

/** Interfaces de red sin los renglones vacíos. */
function toNetwork(values: DeviceSchemaType["network"]): IDeviceNetwork[] {
  return values
    .map((item) => ({
      description: orNull(item.description),
      mac: orNull(item.mac),
      ip: orNull(item.ip),
      hostname: orNull(item.hostname),
      gateway: orNull(item.gateway),
      dns: item.dns.map((dns) => dns.trim()).filter(Boolean),
      vlan: orNull(item.vlan),
      port: orNull(item.port),
    }))
    .filter((item) => item.dns.length || Object.entries(item).some(([key, value]) => key !== "dns" && value));
}

/** Alta: todo, sin las contraseñas vacías. */
export function toCreateDeviceInput(values: DeviceSchemaType): CreateDeviceInput {
  const type = values.type as DeviceType;
  const credentials: CreateDeviceInput["credentials"] = {
    adminUser: orNull(values.credentials.adminUser),
    user: orNull(values.credentials.user),
  };
  if (values.credentials.adminPassword) credentials.adminPassword = values.credentials.adminPassword;
  if (values.credentials.userPassword) credentials.userPassword = values.credentials.userPassword;
  return {
    name: values.name.trim(),
    type,
    status: values.status,
    notes: orNull(values.notes),
    specs: toSpecs(values.specs, type),
    network: toNetwork(values.network),
    credentials,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Edición: solo lo que cambió respecto al dispositivo guardado. Las contraseñas solo si se cambian o se quitan. */
export function toUpdateDeviceInput(values: DeviceSchemaType, device: IDevice): UpdateDeviceInput {
  const type = values.type as DeviceType;
  // Lo guardado pasa por la misma conversión, sin validarlo otra vez (puede no cumplir los topes del front)
  const before = toCreateDeviceInput(toDeviceValues(device) as DeviceSchemaType);
  const after = toCreateDeviceInput(values);
  const changes: UpdateDeviceInput = {};
  if (after.name !== before.name) changes.name = after.name;
  if (after.type !== before.type) changes.type = type;
  if (after.status !== before.status) changes.status = after.status;
  if (after.notes !== before.notes) changes.notes = after.notes;
  if (!same(after.network, before.network)) changes.network = after.network;

  const specs: Partial<IDeviceSpecs> = {};
  for (const key of Object.keys(after.specs) as (keyof IDeviceSpecs)[]) {
    if (!same(after.specs[key], before.specs[key])) (specs as Record<string, unknown>)[key] = after.specs[key];
  }
  if (Object.keys(specs).length) changes.specs = specs;

  const credentials: NonNullable<UpdateDeviceInput["credentials"]> = {};
  if (after.credentials?.adminUser !== before.credentials?.adminUser)
    credentials.adminUser = after.credentials?.adminUser ?? null;
  if (after.credentials?.user !== before.credentials?.user) credentials.user = after.credentials?.user ?? null;
  const { adminPassword, adminPasswordMode, userPassword, userPasswordMode } = values.credentials;
  const admin = secretValue(adminPassword, adminPasswordMode, device.credentials.hasAdminPassword);
  const user = secretValue(userPassword, userPasswordMode, device.credentials.hasUserPassword);
  if (admin !== undefined) credentials.adminPassword = admin;
  if (user !== undefined) credentials.userPassword = user;
  if (Object.keys(credentials).length) changes.credentials = credentials;
  return changes;
}

// ---- Asignación ----

export const ASSIGNEE_KINDS = ["employee", "external"] as const;

export const assignmentSchema = (mode: "assign" | "edit", saved: { emailPassword: boolean; pin: boolean }) =>
  z
    .object({
      kind: z.enum(ASSIGNEE_KINDS),
      employeeId: z.string().nullable(),
      external: z.object({
        firstName: text(100),
        lastName: text(100),
        position: text(100),
        department: text(100),
        company: text(100),
        phone: text(30),
        email: optionalEmail,
      }),
      branchId: z.string().nullable(),
      departmentId: z.string().nullable(),
      location: text(150),
      contact: z.object({
        phone: z.string().trim(),
        phoneOriginal: z.custom<IPhone | null>(),
        extension: text(20),
        email: optionalEmail,
      }),
      accountEmail: optionalEmail,
      emailPassword: secret(200),
      emailPasswordMode: z.enum(SECRET_MODES),
      pin: secret(20),
      pinMode: z.enum(SECRET_MODES),
      assignedAt: z.string().nullable(),
      // Quién firma la responsiva por la empresa
      companySignerId: z.string().nullable(),
    })
    .superRefine((value, ctx) => {
      if (mode === "assign" && value.kind === "employee" && !value.employeeId) {
        ctx.addIssue({ code: "custom", path: ["employeeId"], message: "Elige al empleado" });
      }
      // Mismo mensaje que el back
      if (value.kind === "employee" && value.companySignerId && value.companySignerId === value.employeeId) {
        ctx.addIssue({
          code: "custom",
          path: ["companySignerId"],
          message: "Quien firma por la empresa no puede ser quien recibe el equipo",
        });
      }
      if (value.kind === "external") {
        const required = [
          ["firstName", "El nombre es obligatorio"],
          ["lastName", "El apellido es obligatorio"],
          ["position", "El puesto es obligatorio"],
          ["department", "El departamento es obligatorio"],
        ] as const;
        for (const [key, message] of required) {
          if (!value.external[key]) ctx.addIssue({ code: "custom", path: ["external", key], message });
        }
      }
      if (!checkPhone(value.contact))
        ctx.addIssue({ code: "custom", path: ["contact", "phone"], message: "El celular debe tener 10 dígitos" });
      checkSecret(ctx, ["emailPassword"], value.emailPassword, value.emailPasswordMode, saved.emailPassword);
      checkSecret(ctx, ["pin"], value.pin, value.pinMode, saved.pin);
    });

export type AssignmentSchemaInput = z.input<ReturnType<typeof assignmentSchema>>;
export type AssignmentSchemaType = z.output<ReturnType<typeof assignmentSchema>>;

const EMPTY_EXTERNAL = { firstName: "", lastName: "", position: "", department: "", company: "", phone: "", email: "" };

/**
 * Valores del modal. Asignar: vacío. Reasignar: conserva el celular y la extensión, que son del equipo. Editar: la
 * asignación actual.
 */
export function toAssignmentValues(
  mode: "assign" | "reassign" | "edit",
  current: IDeviceAssignment | null,
): AssignmentSchemaInput {
  const edit = mode === "edit" && current;
  const keepContact = mode !== "assign" && current;
  const external = edit ? current.externalPerson : null;
  return {
    kind: edit && current.externalPerson ? "external" : "employee",
    employeeId: edit ? (current.employee?.id ?? null) : null,
    external: external
      ? { ...external, company: external.company ?? "", phone: external.phone ?? "", email: external.email ?? "" }
      : EMPTY_EXTERNAL,
    branchId: edit ? current.branchId : null,
    departmentId: edit ? (current.department?.id ?? null) : null,
    location: edit ? (current.location ?? "") : "",
    contact: {
      phone: keepContact ? phoneText(current.contact.phone) : "",
      phoneOriginal: keepContact ? current.contact.phone : null,
      extension: keepContact ? (current.contact.extension ?? "") : "",
      email: edit ? (current.contact.email ?? "") : "",
    },
    accountEmail: edit ? (current.accountEmail ?? "") : "",
    emailPassword: "",
    emailPasswordMode: "keep",
    pin: "",
    pinMode: "keep",
    assignedAt: null,
    companySignerId: edit ? (current.companySigner?.id ?? null) : null,
  };
}

/** Contacto según el tipo: el celular solo en celulares y la extensión solo en teléfonos IP; el correo siempre. */
function toContact(values: AssignmentSchemaType["contact"], type: DeviceType) {
  return {
    phone: type === "cellphone" ? toPhone(values.phone, values.phoneOriginal) : null,
    extension: type === "ipPhone" ? orNull(values.extension) : null,
    email: orNull(values.email),
  };
}

const toExternal = (values: AssignmentSchemaType["external"]) => ({
  firstName: values.firstName.trim(),
  lastName: values.lastName.trim(),
  position: values.position.trim(),
  department: values.department.trim(),
  company: orNull(values.company),
  phone: orNull(values.phone),
  email: orNull(values.email),
});

export function toAssignInput(values: AssignmentSchemaType, type: DeviceType): AssignDeviceInput {
  const input: AssignDeviceInput = {
    branchId: values.branchId,
    departmentId: values.departmentId,
    location: orNull(values.location),
    contact: toContact(values.contact, type),
    accountEmail: orNull(values.accountEmail),
    emailPassword: values.emailPassword || null,
    pin: values.pin || null,
    assignedAt: values.assignedAt || null,
  };
  if (values.kind === "employee") input.employeeId = values.employeeId;
  else input.externalPerson = toExternal(values.external);
  // Vacío no se manda: el back pone al empleado ligado al usuario que asigna
  if (values.companySignerId) input.companySignerId = values.companySignerId;
  return input;
}

/** Editar la asignación: solo lo que cambió (la persona externa, solo si es externa). */
export function toUpdateAssignmentInput(
  values: AssignmentSchemaType,
  current: IDeviceAssignment,
  type: DeviceType,
): UpdateAssignmentInput {
  const changes: UpdateAssignmentInput = {};
  if (current.externalPerson) {
    const after = toExternal(values.external);
    const external: Partial<typeof after> = {};
    for (const key of Object.keys(after) as (keyof typeof after)[]) {
      if ((after[key] ?? null) !== (current.externalPerson[key] ?? null)) (external as Record<string, unknown>)[key] = after[key];
    }
    if (Object.keys(external).length) changes.externalPerson = external;
  }
  if (values.branchId !== current.branchId) changes.branchId = values.branchId;
  if (values.departmentId !== (current.department?.id ?? null)) changes.departmentId = values.departmentId;
  const location = orNull(values.location);
  if (location !== current.location) changes.location = location;

  const contact = toContact(values.contact, type);
  const contactChanges: UpdateAssignmentInput["contact"] = {};
  if (!same(contact.phone?.e164Number ?? null, current.contact.phone?.e164Number ?? null)) contactChanges.phone = contact.phone;
  if (contact.extension !== current.contact.extension) contactChanges.extension = contact.extension;
  if (contact.email !== current.contact.email) contactChanges.email = contact.email;
  if (Object.keys(contactChanges).length) changes.contact = contactChanges;

  const accountEmail = orNull(values.accountEmail);
  if (accountEmail !== current.accountEmail) changes.accountEmail = accountEmail;
  const emailPassword = secretValue(values.emailPassword, values.emailPasswordMode, current.hasEmailPassword);
  const pin = secretValue(values.pin, values.pinMode, current.hasPin);
  if (emailPassword !== undefined) changes.emailPassword = emailPassword;
  if (pin !== undefined) changes.pin = pin;
  // null = se quitó a quien firma por la empresa
  if (values.companySignerId !== (current.companySigner?.id ?? null)) changes.companySignerId = values.companySignerId;
  return changes;
}

// ---- Recoger ----

// keep = el equipo queda como está (no se manda status)
export const RETURN_STATUSES = ["keep", "inactive", "repair", "retired"] as const;

export const returnSchema = z.object({
  returnedAt: z.string().nullable(),
  status: z.enum(RETURN_STATUSES),
});
export type ReturnSchemaInput = z.input<typeof returnSchema>;

// ---- Firmar la responsiva en persona ----

// saved = su firma guardada; draw = dibujarla (se guarda como su firma)
export const WAIVER_SIGNATURE_MODES = ["saved", "draw"] as const;

export const waiverSignSchema = z.object({
  signerId: z.string().nullable(),
  secret: z.string().max(128, "Máximo 128 caracteres"),
  signatureMode: z.enum(WAIVER_SIGNATURE_MODES),
});
export type WaiverSignSchemaInput = z.input<typeof waiverSignSchema>;
export type WaiverSignSchemaType = z.output<typeof waiverSignSchema>;
