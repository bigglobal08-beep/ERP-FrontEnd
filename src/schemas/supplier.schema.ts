import { z } from "zod";
import type { ISupplier, ISupplierPaymentTerm, SupplierInput } from "@/lib/suppliers/interface";
import { isValidClabe } from "@/lib/suppliers/interface";
import { addressSchema, toAddressValues } from "./address.schema";
import { contactRow, hasAddress, optional, optionalAddress, optionalEmail, orNull, toAddress } from "./client.schema";
import { fiscalSchema, toFiscalValues } from "./fiscal.schema";

// Mismas reglas que el back (suppliers.validator). Lo opcional vacío se manda como null.
const bankRow = z
  .object({
    id: z.string().optional(),
    bank: z.string().trim().min(1, "Banco: campo obligatorio").max(80, "Máximo 80 caracteres"),
    accountNumber: z
      .string()
      .trim()
      .max(34, "Máximo 34 caracteres")
      .refine((value) => !value || /^[A-Za-z0-9 -]+$/.test(value), "Solo letras, números, espacios y guiones"),
    clabe: z
      .string()
      .trim()
      .refine((value) => !value || isValidClabe(value), "La CLABE debe tener 18 dígitos y un dígito verificador válido"),
    holder: z.string().trim().min(1, "Titular: campo obligatorio").max(160, "Máximo 160 caracteres"),
    currency: z.enum(["MXN", "USD"]),
    swift: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => !value || /^[A-Z0-9]{1,20}$/.test(value), "Solo letras y números"),
    principal: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!value.clabe && !value.accountNumber) ctx.addIssue({ code: "custom", path: ["clabe"], message: "Captura la CLABE o el número de cuenta" });
  });

const isoDate = z.string().nullable();

export const paymentTermRow = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(1, "Nombre: campo obligatorio").max(80, "Máximo 80 caracteres"),
    days: z.number("Indica los días").int("Días enteros").min(0, "No puede ser negativo").max(365, "Máximo 365 días"),
    discount: z.number("Indica el descuento").min(0, "No puede ser negativo").max(100, "Máximo 100 %"),
    minimumAmount: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
    validFrom: isoDate,
    validTo: isoDate,
    paymentForm: z.string().nullable(),
    notes: z.string().trim().max(300, "Máximo 300 caracteres"),
  })
  .superRefine((value, ctx) => {
    if (value.validFrom && value.validTo && value.validTo < value.validFrom) {
      ctx.addIssue({ code: "custom", path: ["validTo"], message: "La vigencia termina antes de empezar" });
    }
  });

const optionalNumber = (label: string, integer = false) =>
  (integer ? z.number(`${label}: debe ser un número`).int("Días enteros") : z.number(`${label}: debe ser un número`)).min(0, "No puede ser negativo").nullable();

export const supplierSchema = z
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
    origin: z.enum(["national", "foreign"]),
    currency: z.enum(["MXN", "USD"]),
    foreignTaxId: optional(40, "ID fiscal extranjero"),
    fiscal: fiscalSchema,
    billingEmails: z.array(z.object({ email: z.email("Ingresa un correo válido").trim().toLowerCase() })).max(10, "Máximo 10 correos"),
    creditDays: z.number("Indica los días de crédito").int("Días enteros").min(0, "No puede ser negativo").max(365, "Máximo 365 días"),
    creditLimit: optionalNumber("Límite de crédito"),
    paymentForm: z.string().nullable(),
    paymentMethod: z.string().nullable(),
    buyerId: z.string().nullable(),
    paymentTerms: z.array(paymentTermRow).max(20, "Máximo 20 condiciones"),
    leadTimeDays: optionalNumber("Tiempo de entrega", true),
    minimumOrder: optionalNumber("Pedido mínimo"),
    bankAccounts: z.array(bankRow).max(10, "Máximo 10 cuentas"),
    contacts: z.array(contactRow).max(50, "Máximo 50 contactos"),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (hasAddress(value.address)) {
      const result = addressSchema.safeParse(value.address);
      if (!result.success) result.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: ["address", ...issue.path] }));
    }
    value.paymentTerms.forEach((term, index) => {
      if (term.days > value.creditDays) {
        ctx.addIssue({ code: "custom", path: ["paymentTerms", index, "days"], message: `Pasa los días de crédito del proveedor (${value.creditDays})` });
      }
    });
    const emails = new Set<string>();
    value.billingEmails.forEach((row, index) => {
      if (emails.has(row.email)) ctx.addIssue({ code: "custom", path: ["billingEmails", index, "email"], message: "Correo repetido" });
      emails.add(row.email);
    });
  });

export type SupplierSchemaInput = z.input<typeof supplierSchema>;
export type SupplierSchemaType = z.output<typeof supplierSchema>;

export const toSupplierValues = (supplier?: ISupplier): SupplierSchemaInput => ({
  code: supplier?.code ?? "",
  name: supplier?.name ?? "",
  tradeName: supplier?.tradeName ?? "",
  activity: supplier?.activity ?? "",
  tags: supplier?.tags ?? [],
  phone: supplier?.phone ?? "",
  email: supplier?.email ?? "",
  address: toAddressValues(supplier?.address),
  origin: supplier?.origin ?? "national",
  currency: supplier?.currency ?? "MXN",
  foreignTaxId: supplier?.foreignTaxId ?? "",
  fiscal: toFiscalValues(supplier?.fiscal),
  billingEmails: (supplier?.billingEmails ?? []).map((email) => ({ email })),
  creditDays: supplier?.creditDays ?? 0,
  creditLimit: supplier?.creditLimit ?? null,
  paymentForm: supplier?.paymentForm ?? null,
  paymentMethod: supplier?.paymentMethod ?? null,
  buyerId: supplier?.buyerId ?? null,
  paymentTerms: (supplier?.paymentTerms ?? []).map((term) => ({ ...term, notes: term.notes ?? "" })),
  leadTimeDays: supplier?.leadTimeDays ?? null,
  minimumOrder: supplier?.minimumOrder ?? null,
  bankAccounts: (supplier?.bankAccounts ?? []).map((account) => ({
    ...account,
    accountNumber: account.accountNumber ?? "",
    clabe: account.clabe ?? "",
    swift: account.swift ?? "",
  })),
  contacts: (supplier?.contacts ?? []).map((contact) => ({ ...contact, position: contact.position ?? "", phone: contact.phone ?? "", email: contact.email ?? "" })),
  active: supplier?.active ?? true,
});

export const toSupplierInput = (values: SupplierSchemaType): SupplierInput => ({
  code: orNull(values.code),
  name: values.name,
  tradeName: orNull(values.tradeName),
  activity: orNull(values.activity),
  tags: values.tags,
  phone: orNull(values.phone),
  email: orNull(values.email),
  address: hasAddress(values.address) ? toAddress(addressSchema.parse(values.address)) : null,
  origin: values.origin,
  currency: values.currency,
  foreignTaxId: values.origin === "foreign" ? orNull(values.foreignTaxId) : null,
  fiscal: {
    rfc: values.fiscal.rfc || null,
    businessName: values.fiscal.businessName || null,
    taxRegime: values.fiscal.taxRegime || null,
    zipCode: values.fiscal.zipCode || null,
  },
  billingEmails: [...new Set(values.billingEmails.map((row) => row.email))],
  creditDays: values.creditDays,
  creditLimit: values.creditDays > 0 ? values.creditLimit : null,
  paymentForm: values.paymentForm || null,
  paymentMethod: values.paymentMethod || null,
  buyerId: values.buyerId || null,
  paymentTerms: values.paymentTerms.map((term) => ({
    ...(term.id ? { id: term.id } : {}),
    name: term.name,
    days: term.days,
    discount: term.discount,
    minimumAmount: term.minimumAmount,
    validFrom: term.validFrom || null,
    validTo: term.validTo || null,
    paymentForm: term.paymentForm || null,
    notes: orNull(term.notes),
  })),
  leadTimeDays: values.leadTimeDays,
  minimumOrder: values.minimumOrder,
  bankAccounts: values.bankAccounts.map((account) => ({
    ...(account.id ? { id: account.id } : {}),
    bank: account.bank,
    accountNumber: orNull(account.accountNumber),
    clabe: orNull(account.clabe),
    holder: account.holder,
    currency: account.currency,
    swift: orNull(account.swift),
    principal: account.principal,
  })),
  contacts: values.contacts.map((contact) => ({
    ...(contact.id ? { id: contact.id } : {}),
    name: contact.name,
    position: orNull(contact.position),
    phone: orNull(contact.phone),
    email: orNull(contact.email),
    principal: contact.principal,
  })),
  active: values.active,
});

/** ¿Cambiaron las cuentas respecto a como estaban? (para pedir el motivo antes de guardar). */
export function bankAccountsChanged(before: ISupplier["bankAccounts"], after: SupplierInput["bankAccounts"]): boolean {
  if (before.length !== after.length) return true;
  return after.some((account) => {
    const old = before.find((item) => item.id === account.id);
    if (!old) return true;
    return (
      old.bank !== account.bank ||
      (old.accountNumber ?? null) !== account.accountNumber ||
      (old.clabe ?? null) !== account.clabe ||
      old.holder !== account.holder ||
      old.currency !== account.currency ||
      (old.swift ?? null) !== account.swift ||
      old.principal !== account.principal
    );
  });
}

export type PaymentTermRowValues = z.input<typeof paymentTermRow>;

/** Tabulador de pronto pago a los valores del formulario (Proveedores y órdenes de compra). */
export const toPaymentTermRows = (terms: ISupplierPaymentTerm[] = []): PaymentTermRowValues[] =>
  terms.map((term) => ({ ...term, notes: term.notes ?? "" }));

/** Valores del formulario al body (ids que ya existían se conservan). */
export const toPaymentTermsInput = (rows: z.output<typeof paymentTermRow>[]) =>
  rows.map((term) => ({
    ...(term.id ? { id: term.id } : {}),
    name: term.name,
    days: term.days,
    discount: term.discount,
    minimumAmount: term.minimumAmount,
    validFrom: term.validFrom || null,
    validTo: term.validTo || null,
    paymentForm: term.paymentForm || null,
    notes: term.notes || null,
  }));
