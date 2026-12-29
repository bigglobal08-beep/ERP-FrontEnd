import { z } from "zod";
import type { IDriver, ITrailer, IVehicle } from "@/lib/fleet/interface";

// Mismas reglas que el validador del back (fleet.validator.ts)
const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);
const RFC = /^([A-ZÑ&]{3,4}\d{6}[A-Z\d]{3})?$/;
const rfc = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => RFC.test(value), "El RFC no tiene un formato válido");
const plate = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase().replace(/[\s-]/g, ""))
  .refine((value) => /^[A-Z0-9]{5,10}$/.test(value), "La placa debe tener de 5 a 10 letras o números");
const year = z
  .number()
  .int()
  .min(1950, "Año no válido")
  .max(new Date().getFullYear() + 1, "Año no válido")
  .nullable();
const common = {
  code: text(20),
  branchId: z.string().min(1, "Elige la sucursal"),
  notes: text(1000),
};

export const vehicleSchema = z
  .object({
    ...common,
    description: z.string().trim().min(2, "Escribe la descripción").max(120),
    brand: text(60),
    model: text(60),
    year,
    color: text(40),
    vin: text(30),
    plate,
    vehicleConfig: z.string(),
    grossWeight: z.number().positive("Debe ser mayor que 0").max(200, "En toneladas (máximo 200)").nullable(),
    permitType: z.string(),
    permitNumber: text(50),
    insurer: text(80),
    policyNumber: text(40),
    policyExpires: z.string(),
    cargoInsurer: text(80),
    cargoPolicyNumber: text(40),
    environmentalInsurer: text(80),
    environmentalPolicyNumber: text(40),
    verificationExpires: z.string(),
    ownership: z.enum(["own", "leased"]),
    lessorRfc: rfc,
    lessorName: text(254),
    capacityKg: z.number().min(0).nullable(),
    capacityM3: z.number().min(0).nullable(),
    defaultDriverId: z.string(),
    defaultTrailerIds: z.array(z.string()).max(2, "A lo más 2 remolques"),
  })
  .refine((values) => values.ownership === "own" || (values.lessorRfc && values.lessorName), {
    message: "Arrendado: captura el RFC y el nombre del arrendador",
    path: ["lessorRfc"],
  });

export const trailerSchema = z.object({
  ...common,
  description: z.string().trim().min(2, "Escribe la descripción").max(120),
  subtype: z.string(),
  plate,
  brand: text(60),
  year,
});

export const driverSchema = z.object({
  ...common,
  name: z.string().trim().min(3, "Escribe el nombre").max(120),
  rfc,
  licenseNumber: text(20),
  licenseType: z.string(),
  licenseExpires: z.string(),
  phone: text(30),
  email: text(120).refine((value) => !value || z.email().safeParse(value).success, "Ingresa un correo válido"),
  external: z.boolean(),
  userId: z.string().nullable(),
});

export type VehicleSchemaInput = z.input<typeof vehicleSchema>;
export type TrailerSchemaInput = z.input<typeof trailerSchema>;
export type DriverSchemaInput = z.input<typeof driverSchema>;

const s = (value: string | null | undefined) => value ?? "";

export const toVehicleValues = (vehicle: IVehicle | undefined, branchId: string): VehicleSchemaInput => ({
  code: s(vehicle?.code),
  branchId: vehicle?.branchId ?? branchId,
  notes: s(vehicle?.notes),
  description: s(vehicle?.description),
  brand: s(vehicle?.brand),
  model: s(vehicle?.model),
  year: vehicle?.year ?? null,
  color: s(vehicle?.color),
  vin: s(vehicle?.vin),
  plate: s(vehicle?.plate),
  vehicleConfig: s(vehicle?.vehicleConfig),
  grossWeight: vehicle?.grossWeight ?? null,
  permitType: s(vehicle?.permitType),
  permitNumber: s(vehicle?.permitNumber),
  insurer: s(vehicle?.insurer),
  policyNumber: s(vehicle?.policyNumber),
  policyExpires: s(vehicle?.policyExpires),
  cargoInsurer: s(vehicle?.cargoInsurer),
  cargoPolicyNumber: s(vehicle?.cargoPolicyNumber),
  environmentalInsurer: s(vehicle?.environmentalInsurer),
  environmentalPolicyNumber: s(vehicle?.environmentalPolicyNumber),
  verificationExpires: s(vehicle?.verificationExpires),
  ownership: vehicle?.ownership ?? "own",
  lessorRfc: s(vehicle?.lessorRfc),
  lessorName: s(vehicle?.lessorName),
  capacityKg: vehicle?.capacityKg ?? null,
  capacityM3: vehicle?.capacityM3 ?? null,
  defaultDriverId: s(vehicle?.defaultDriverId),
  defaultTrailerIds: vehicle?.defaultTrailerIds ?? [],
});

export const toTrailerValues = (trailer: ITrailer | undefined, branchId: string): TrailerSchemaInput => ({
  code: s(trailer?.code),
  branchId: trailer?.branchId ?? branchId,
  notes: s(trailer?.notes),
  description: s(trailer?.description),
  subtype: s(trailer?.subtype),
  plate: s(trailer?.plate),
  brand: s(trailer?.brand),
  year: trailer?.year ?? null,
});

export const toDriverValues = (driver: IDriver | undefined, branchId: string): DriverSchemaInput => ({
  code: s(driver?.code),
  branchId: driver?.branchId ?? branchId,
  notes: s(driver?.notes),
  name: s(driver?.name),
  rfc: s(driver?.rfc),
  licenseNumber: s(driver?.licenseNumber),
  licenseType: s(driver?.licenseType),
  licenseExpires: s(driver?.licenseExpires),
  phone: s(driver?.phone),
  email: s(driver?.email),
  external: driver?.external ?? false,
  userId: driver?.userId ?? null,
});

/** Vacíos a null para el API (el back también los limpia). */
export const toFleetInput = (values: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === "" ? null : value]));
