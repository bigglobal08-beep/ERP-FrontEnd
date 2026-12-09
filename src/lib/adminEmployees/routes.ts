// Rutas de Administración de empleados. Módulo normal (no "use client"): las usan páginas de servidor y componentes de cliente
export const EMPLOYEE_CONFIG_PATH = "/app/admin-employees/configSystem";
/** Clave del módulo en el admin. */
export const EMPLOYEES_MODULE = "admin-employees";
/** Sección de permisos del submenú Configuración (sus campos son las secciones de las reglas). */
export const EMPLOYEE_CONFIG_PERMISSION = "admin-employees-config";

/** Submenú Empleados y su sección de permisos. */
export const EMPLOYEES_PATH = "/app/admin-employees/employees";
export const EMPLOYEES_PERMISSION = "admin-employees-employees";
export const newEmployeeHref = `${EMPLOYEES_PATH}?view_type=form`;
export const employeeHref = (id: string) => `${EMPLOYEES_PATH}?id=${encodeURIComponent(id)}`;

/** Submenú Departamentos (con la pestaña Puestos) y su sección de permisos. */
export const DEPARTMENTS_PATH = "/app/admin-employees/departments";
export const DEPARTMENTS_PERMISSION = "admin-employees-departments";
