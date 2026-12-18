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
/** Plantilla de carga masiva (route handler que reenvía el .xlsx del API). */
export const EMPLOYEES_TEMPLATE_HREF = `${EMPLOYEES_PATH}/download`;

/** Submenú Departamentos (con la pestaña Puestos) y su sección de permisos. */
export const DEPARTMENTS_PATH = "/app/admin-employees/departments";
export const DEPARTMENTS_PERMISSION = "admin-employees-departments";

/** Submenú Checadores (tablets) y su sección de permisos. */
export const CHECKERS_PATH = "/app/admin-employees/checkers";
export const CHECKERS_PERMISSION = "admin-employees-checkers";

/** Submenú Checadas (con la pestaña Sin conexión) y su sección de permisos. */
export const ATTENDANCE_PATH = "/app/admin-employees/attendance";
export const ATTENDANCE_PERMISSION = "admin-employees-attendance";

/** Organigrama: lo ve quien lee Empleados o Departamentos (no tiene sección de permisos propia). */
export const ORG_CHART_PATH = "/app/admin-employees/org-chart";

/** Submenú Faltas (con la pestaña Proceso) y su sección de permisos. Campos: justify y cancel. */
export const ABSENCES_PATH = "/app/admin-employees/absences";
export const ABSENCES_PERMISSION = "admin-employees-absences";

/** Submenú Permisos (vista de RH: ver y eliminar; pedir y firmar es en el portal) y su sección de permisos. */
export const PERMITS_PATH = "/app/admin-employees/permits";
export const PERMITS_PERMISSION = "admin-employees-permits";

/** Submenú Vacaciones (vista de RH) y su sección de permisos: read ver, create ajustes, delete eliminar. */
export const VACATIONS_PATH = "/app/admin-employees/vacations";
export const VACATIONS_PERMISSION = "admin-employees-vacations";
export const OVERTIME_PATH = "/app/admin-employees/overtime";
export const OVERTIME_PERMISSION = "admin-employees-overtime";

/** Submenú Incapacidades (solo RH, sin portal ni firmas) y su sección de permisos. */
export const DISABILITIES_PATH = "/app/admin-employees/disabilities";
export const DISABILITIES_PERMISSION = "admin-employees-disabilities";
export const disabilityHref = (id: string) => `${DISABILITIES_PATH}?id=${encodeURIComponent(id)}`;

/** Submenú Actas de inasistencia (vista de RH; cada firmante firma también desde su portal) y su sección de permisos. */
export const ABSENCE_ACTS_PATH = "/app/admin-employees/absence-acts";
export const ABSENCE_ACTS_PERMISSION = "admin-employees-absence-acts";
export const absenceActHref = (id: string) => `${ABSENCE_ACTS_PATH}/${encodeURIComponent(id)}`;
/** PDF del acta (route handler que lo pide con la sesión). */
export const absenceActPdfHref = (id: string) => `${absenceActHref(id)}/pdf`;

/** Submenú Penalizaciones (pendientes, penalizaciones y su detalle; cada firmante firma también desde su portal). */
export const PENALTIES_PATH = "/app/admin-employees/penalties";
export const PENALTIES_PERMISSION = "admin-employees-penalties";
export const penaltyHref = (id: string) => `${PENALTIES_PATH}/${encodeURIComponent(id)}`;
export const penaltyPdfHref = (id: string) => `${penaltyHref(id)}/pdf`;
