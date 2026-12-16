import { z } from "zod";
import type { ClientInput, IClient } from "@/lib/clients/interface";
import { addressSchema, toAddressValues, type IAddress } from "./address.schema";
import { fiscalSchema, toFiscalInput, toFiscalValues } from "./fiscal.schema";

// Mismas reglas que el back (clients.validator). Lo opcional vacío se manda como null.
export const optional = (max: number, label: string) => z.string().trim().max(max, `${label}: máximo ${max} caracteres`);
export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => !value || z.email().safeParse(value).success, "Ingresa un correo válido");

// Domicilio principal opcional: vacío = sin domicilio; con algún dato se piden los obligatorios
const ADDRESS_KEYS = ["street", "exteriorNumber", "interiorNumber", "neighborhood", "city", "state", "zipCode"] as const;
export const optionalAddress = addressSchema.extend({
  street: z.string().trim(),
  exteriorNumber: z.string().trim(),
  neighborhood: z.string().trim(),
  city: z.string().trim(),
  state: z.string().trim(),
  zipCode: z.string().trim(),
  country: z.string().trim(),
});
export const hasAddress = (address: z.input<typeof optionalAddress>) => ADDRESS_KEYS.some((key) => !!address[key]?.trim());

export const contactRow = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nombre del contacto: campo obligatorio").max(120, "Máximo 120 caracteres"),
  position: optional(80, "Puesto"),
  phone: optional(30, "Teléfono"),
  email: optionalEmail,
  principal: z.boolean(),
});

const deliveryRow = z.object({
  id: z.string().optional(),
  alias: z.string().trim().min(1, "Alias: campo obligatorio").max(80, "Máximo 80 caracteres"),
  address: addressSchema,
  receiver: optional(120, "Recibe"),
  phone: optional(30, "Teléfono"),
  isDefault: z.boolean(),
});

export const clientSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => !value || /^[A-Z0-9][A-Z0-9-]{0,19}$/.test(value), "El código son letras, números y guiones, hasta 20"),
    name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(200, "Máximo 200 caracteres"),
    tradeName: optional(200, "Nombre comercial"),
    activity: optional(120, "Actividad"),
    tags: z.array(z.string().trim().min(1).max(40)).max(20, "Máximo 20 etiquetas"),
    phone: optional(30, "Teléfono"),
    email: optionalEmail,
    address: optionalAddress,
    fiscal: fiscalSchema,
    // Renglones { email } para editarlos con FieldOne2many; al back va la lista de textos
    billingEmails: z.array(z.object({ email: z.email("Ingresa un correo válido").trim().toLowerCase() })).max(10, "Máximo 10 correos"),
    withholdingTaxIds: z.array(z.string()).max(10),
    priceList: z.string().nullable(),
    salespersonId: z.string().nullable(),
    shippingMethodId: z.string().nullable(),
    creditDays: z.number("Indica los días de crédito").int("Días enteros").min(0, "No puede ser negativo").max(365, "Máximo 365 días"),
    creditLimit: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
    promissoryNote: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
    paymentForm: z.string().nullable(),
    paymentMethod: z.string().nullable(),
    contacts: z.array(contactRow).max(50, "Máximo 50 contactos"),
    deliveryAddresses: z.array(deliveryRow).max(50, "Máximo 50 domicilios"),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (hasAddress(value.address)) {
      const result = addressSchema.safeParse(value.address);
      if (!result.success) result.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: ["address", ...issue.path] }));
    }
    const emails = new Set<string>();
    value.billingEmails.forEach((row, index) => {
      if (emails.has(row.email)) ctx.addIssue({ code: "custom", path: ["billingEmails", index, "email"], message: "Correo repetido" });
      emails.add(row.email);
    });
    const aliases = new Set<string>();
    value.deliveryAddresses.forEach((row, index) => {
      const key = row.alias.trim().toLowerCase();
      if (key && aliases.has(key)) ctx.addIssue({ code: "custom", path: ["deliveryAddresses", index, "alias"], message: "Alias repetido" });
      aliases.add(key);
    });
  });

export type ClientSchemaInput = z.input<typeof clientSchema>;
export type ClientSchemaType = z.output<typeof clientSchema>;

export const toClientValues = (client?: IClient): ClientSchemaInput => ({
  code: client?.code ?? "",
  name: client?.name ?? "",
  tradeName: client?.tradeName ?? "",
  activity: client?.activity ?? "",
  tags: client?.tags ?? [],
  phone: client?.phone ?? "",
  email: client?.email ?? "",
  address: client?.address ? toAddressValues(client.address) : { ...toAddressValues(null) },
  fiscal: toFiscalValues(client?.fiscal),
  billingEmails: (client?.billingEmails ?? []).map((email) => ({ email })),
  withholdingTaxIds: client?.withholdingTaxIds ?? [],
  priceList: client?.priceList ?? null,
  salespersonId: client?.salespersonId ?? null,
  shippingMethodId: client?.shippingMethodId ?? null,
  creditDays: client?.creditDays ?? 0,
  creditLimit: client?.creditLimit ?? null,
  promissoryNote: client?.promissoryNote ?? null,
  paymentForm: client?.paymentForm ?? null,
  paymentMethod: client?.paymentMethod ?? null,
  contacts: (client?.contacts ?? []).map((contact) => ({
    ...contact,
    position: contact.position ?? "",
    phone: contact.phone ?? "",
    email: contact.email ?? "",
  })),
  deliveryAddresses: (client?.deliveryAddresses ?? []).map((row) => ({
    ...row,
    address: toAddressValues(row.address),
    receiver: row.receiver ?? "",
    phone: row.phone ?? "",
  })),
  active: client?.active ?? true,
});

export const orNull = (value: string) => value || null;
export const toAddress = (address: z.output<typeof addressSchema>): IAddress => ({ ...address, interiorNumber: address.interiorNumber || null });

export const toClientInput = (values: ClientSchemaType): ClientInput => ({
  code: orNull(values.code),
  name: values.name,
  tradeName: orNull(values.tradeName),
  activity: orNull(values.activity),
  tags: values.tags,
  phone: orNull(values.phone),
  email: orNull(values.email),
  address: hasAddress(values.address) ? toAddress(addressSchema.parse(values.address)) : null,
  fiscal: toFiscalInput(values.fiscal),
  billingEmails: [...new Set(values.billingEmails.map((row) => row.email))],
  withholdingTaxIds: values.withholdingTaxIds,
  priceList: values.priceList || null,
  salespersonId: values.salespersonId || null,
  shippingMethodId: values.shippingMethodId || null,
  creditDays: values.creditDays,
  creditLimit: values.creditDays > 0 ? values.creditLimit : null,
  promissoryNote: values.promissoryNote,
  paymentForm: values.paymentForm || null,
  paymentMethod: values.paymentMethod || null,
  contacts: values.contacts.map((contact) => ({
    ...(contact.id ? { id: contact.id } : {}),
    name: contact.name,
    position: orNull(contact.position),
    phone: orNull(contact.phone),
    email: orNull(contact.email),
    principal: contact.principal,
  })),
  deliveryAddresses: values.deliveryAddresses.map((row) => ({
    ...(row.id ? { id: row.id } : {}),
    alias: row.alias,
    address: toAddress(row.address),
    receiver: orNull(row.receiver),
    phone: orNull(row.phone),
    isDefault: row.isDefault,
  })),
  active: values.active,
});
