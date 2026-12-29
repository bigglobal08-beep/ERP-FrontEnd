// Carga masiva de empleados: lo que responde el back al revisar y al confirmar el archivo.
// Solo da de alta: el que ya existe se omite (reason dice por qué) y no se le cambia nada.
import type { IImportIssue } from "@/lib/import/interface";

export interface IEmployeeImportItem {
  // Fila del Excel
  row: number;
  action: "create" | "omit";
  // El que tendrá (alta) o el del que ya existe (omitido)
  employeeNumber: number | null;
  name: string;
  // Por qué se omite, ej. "Ya existe (CURP): #12 Ana López"
  reason: string | null;
}

export interface IEmployeeImportSummary {
  creates: number;
  omitted: number;
  errors: IImportIssue[];
  // Errores que no vienen en la lista
  moreErrors: number;
  items: IEmployeeImportItem[];
  moreItems: number;
}

export const EMPLOYEE_IMPORT_HELP =
  "Llena una fila por empleado. Obligatorios: Nombre(s), Apellidos y Fecha de ingreso. Si un empleado ya existe se omite, así que puedes subir el mismo archivo otra vez sin duplicar.";

export const NO_NIP_AFTER_IMPORT =
  "Los empleados nuevos no tienen NIP: genéralo desde su ficha para que puedan entrar. Los que traían contraseña de checador ya pueden checar.";
