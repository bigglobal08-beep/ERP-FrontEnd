"use server";

import type {
  DepartmentInput,
  EmployeeGender,
  EmployeeInput,
  EmployeeListRole,
  EmployeeScheduleInput,
  EmployeeStatus,
  IDepartment,
  IEmployee,
  IEmployeeFormOptions,
  IEmployeeRef,
  IHierarchyLevel,
  IOrgNode,
  IPosition,
  IUserOption,
  PositionInput,
  TerminationType,
} from "@/lib/adminEmployees/interface";
import type { IEmployeeImportSummary } from "@/lib/adminEmployees/employeeImport";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE } from "@/lib/import/interface";

// Empleados, departamentos y puestos (secciones admin-employees-employees y admin-employees-departments). El back
// valida módulo, permisos y campos restringidos. El NIP llega UNA vez en dataExtra.nip (alta y restablecer acceso).
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const employeesPage = { path: "/tenant/app/admin-employees/employees", type: "page" } as const;
const departmentsPage = { path: "/tenant/app/admin-employees/departments", type: "page" } as const;
const BASE = "/tenant/admin-employees";

// ---- Empleados ----

export async function fetchEmployees(args: {
  page?: number;
  limit?: number;
  search?: string;
  status?: EmployeeStatus;
  departmentId?: string;
  positionId?: string;
  branchId?: string;
  gender?: EmployeeGender;
  role?: EmployeeListRole;
  // Solo los que no tienen horario
  withoutSchedule?: boolean;
}) {
  return runAction(() => apiRequest<IEmployee[]>("GET", `${BASE}/employees`, { query: args }));
}

/** Organigrama de los activos; con departmentId, solo esa rama (404 si no existe o está archivado). */
export async function fetchOrgChart(departmentId?: string) {
  return runAction(() => apiRequest<IOrgNode[]>("GET", `${BASE}/employees/org-chart`, { query: { departmentId } }));
}

export async function findEmployeeById(id: string) {
  return runAction(() => apiRequest<IEmployee>("GET", `${BASE}/employees/${pathId(id)}`));
}

/** Departamentos, puestos, turnos y sucursales activos para los selects del formulario. */
export async function fetchEmployeeFormOptions() {
  return runAction(() => apiRequest<IEmployeeFormOptions>("GET", `${BASE}/employees/form-options`));
}

/** Orden, nombre y uso de los cargos de los departamentos (la edita Configuración → Jerarquía). */
export async function fetchHierarchy() {
  return runAction(() => apiRequest<{ levels: IHierarchyLevel[] }>("GET", `${BASE}/hierarchy`));
}

/** Empleados activos para elegir líder y aprobadores (hasta 50, por número). */
export async function fetchEmployeeOptions(search?: string) {
  return runAction(() => apiRequest<IEmployeeRef[]>("GET", `${BASE}/employees/options`, { query: { search } }));
}

export async function createEmployee(data: EmployeeInput) {
  return runAction(() => apiRequest<IEmployee>("POST", `${BASE}/employees`, { body: data }), employeesPage);
}

export async function updateEmployee(id: string, data: Partial<EmployeeInput>) {
  return runAction(() => apiRequest<IEmployee>("PATCH", `${BASE}/employees/${pathId(id)}`, { body: data }), employeesPage);
}

/** Cambia o programa el horario desde `from` (hoy o después): un turno o uno personalizado. Responde el empleado. */
export async function setEmployeeSchedule(id: string, data: EmployeeScheduleInput) {
  return runAction(() => apiRequest<IEmployee>("PUT", `${BASE}/employees/${pathId(id)}/schedule`, { body: { ...data } }), employeesPage);
}

/** Cancela un cambio de horario programado (409 si ya está vigente). */
export async function cancelEmployeeScheduleChange(id: string, from: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return { success: false, status: 400, message: "La fecha no es válida" } as ActionResponse<IEmployee>;
  return runAction(() => apiRequest<IEmployee>("DELETE", `${BASE}/employees/${pathId(id)}/schedule/${from}`), employeesPage);
}

export async function terminateEmployee(id: string, data: { date: string; type: TerminationType; reason: string }) {
  return runAction(() => apiRequest<IEmployee>("POST", `${BASE}/employees/${pathId(id)}/terminate`, { body: data }), employeesPage);
}

export async function rehireEmployee(id: string, data: { hireDate: string }) {
  return runAction(() => apiRequest<IEmployee>("POST", `${BASE}/employees/${pathId(id)}/rehire`, { body: data }), employeesPage);
}

/** NIP nuevo (dataExtra.nip), sin contraseña ni bloqueo; cierra sus sesiones. */
export async function resetEmployeeAccess(id: string) {
  return runAction(() => apiRequest<IEmployee>("POST", `${BASE}/employees/${pathId(id)}/reset-access`), employeesPage);
}

/** Contraseña de checador en claro. Es POST para que cada consulta quede en la bitácora; no se guarda en ningún lado. */
export async function revealCheckerPassword(id: string) {
  return runAction(() => apiRequest<{ checkerPassword: string | null }>("POST", `${BASE}/employees/${pathId(id)}/checker-password`));
}

// Carga masiva (FormData con "file", el .xlsx). review solo revisa y regresa el resumen; apply vuelve a revisar y,
// si no hay errores, da de alta todo junto (con un error no guarda nada y el resumen llega en dataExtra.summary)
async function importEmployees(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IEmployeeImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };

  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<IEmployeeImportSummary>("POST", `${BASE}/employees/import`, {
        query: { mode },
        file: { data, contentType: XLSX_TYPE, name: file.name },
      }),
    mode === "apply" ? employeesPage : undefined,
  );
}

export async function reviewEmployeesImport(formData: FormData) {
  return importEmployees(formData, "review");
}

export async function applyEmployeesImport(formData: FormData) {
  return importEmployees(formData, "apply");
}

/** Usuarios activos de la empresa para ligar a un empleado. */
export async function fetchUserOptions() {
  return runAction(() => apiRequest<IUserOption[]>("GET", "/tenant/users/options"));
}

// ---- Departamentos ----

export async function fetchDepartments(args: { active?: boolean } = {}) {
  return runAction(() => apiRequest<IDepartment[]>("GET", `${BASE}/departments`, { query: args }));
}

export async function createDepartment(data: DepartmentInput) {
  return runAction(() => apiRequest<IDepartment>("POST", `${BASE}/departments`, { body: data }), departmentsPage);
}

export async function updateDepartment(id: string, data: Partial<DepartmentInput>) {
  return runAction(() => apiRequest<IDepartment>("PATCH", `${BASE}/departments/${pathId(id)}`, { body: data }), departmentsPage);
}

// ---- Puestos ----

export async function fetchPositions(args: { departmentId?: string; active?: boolean } = {}) {
  return runAction(() => apiRequest<IPosition[]>("GET", `${BASE}/positions`, { query: args }));
}

export async function createPosition(data: PositionInput) {
  return runAction(() => apiRequest<IPosition>("POST", `${BASE}/positions`, { body: data }), departmentsPage);
}

export async function updatePosition(id: string, data: Partial<PositionInput>) {
  return runAction(() => apiRequest<IPosition>("PATCH", `${BASE}/positions/${pathId(id)}`, { body: data }), departmentsPage);
}
