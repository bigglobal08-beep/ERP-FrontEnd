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
/** Ficha del empleado abierta en la pestaña Documentos (expediente). */
export const employeeDocsHref = (id: string) => `${employeeHref(id)}&tab=documents`;

/** Documentos por vencer de toda la empresa (permiso de leer el expediente, admin-employees-records). */
export const EXPIRING_DOCS_PATH = "/app/admin-employees/expiring-documents";
/** Excel con los mismos filtros (route handler que reenvía el .xlsx del API). */
export const EXPIRING_DOCS_EXCEL_HREF = `${EXPIRING_DOCS_PATH}/download`;
/** Plantilla de carga masiva (route handler que reenvía el .xlsx del API). */
export const EMPLOYEES_TEMPLATE_HREF = `${EMPLOYEES_PATH}/download`;

/** Submenú Departamentos (con la pestaña Puestos) y su sección de permisos. */
export const DEPARTMENTS_PATH = "/app/admin-employees/departments";
export const DEPARTMENTS_PERMISSION = "admin-employees-departments";

/** Submenú Checadores (tablets) y su sección de permisos. */
export const CHECKERS_PATH = "/app/admin-employees/checkers";
export const CHECKERS_PERMISSION = "admin-employees-checkers";

/** Submenú Avisos del tablero (lo que muestran los checadores mientras esperan). Permiso en checkerNotices.ts. */
export const CHECKER_NOTICES_PATH = "/app/admin-employees/checker-notices";

/** Submenú Visitantes (recepción: entrada y salida con firma) y su sección de permisos. */
export const VISITORS_PATH = "/app/admin-employees/visitors";
export const VISITORS_PERMISSION = "admin-employees-visitors";

/** Submenú Pase de lista de emergencia (historial y detalle para palomear) y su sección de permisos. */
export const ROLL_CALLS_PATH = "/app/admin-employees/roll-calls";
export const ROLL_CALLS_PERMISSION = "admin-employees-roll-calls";
export const rollCallHref = (id: string) => `${ROLL_CALLS_PATH}/${encodeURIComponent(id)}`;
/** PDF del pase de lista (route handler que lo pide con la sesión); blank = casillas vacías. */
export const rollCallPdfHref = (id: string, blank = false) => `${rollCallHref(id)}/pdf${blank ? "?blank=true" : ""}`;

/**
 * Submenú Salarios (salario diario de varios empleados a la vez, con historial) y su sección de permisos. Además pide
 * que el salario diario (dailyWage) de Empleados no esté oculto, y para cambiarlo, que no sea de solo lectura.
 */
export const WAGES_PATH = "/app/admin-employees/wages";
export const WAGES_PERMISSION = "admin-employees-wages";

/**
 * Submenú Participación en reportes (incluir o excluir de los cálculos a varios empleados a la vez) y su sección de
 * permisos. Además pide que el campo reportsParticipation de Empleados no esté oculto (ni de solo lectura, para cambiar).
 */
export const PARTICIPATION_PATH = "/app/admin-employees/participation-in-reports";
export const PARTICIPATION_PERMISSION = "admin-employees-participation";

/**
 * Submenú Permisos de empleados (permisos de RH del usuario ligado a cada empleado, de varios a la vez, y la
 * plantilla base que recibe un usuario al ligarlo) y su sección de permisos.
 */
export const EMPLOYEE_PERMISSIONS_PATH = "/app/admin-employees/employee-permissions";
export const EMPLOYEE_PERMISSIONS_PERMISSION = "admin-employees-employee-permissions";

/** Submenú Dispositivos (inventario de TI, asignación e historial) y su sección de permisos. */
export const DEVICES_PATH = "/app/admin-employees/devices";
export const DEVICES_PERMISSION = "admin-employees-devices";
/** Ver las contraseñas de los dispositivos: permiso aparte, sin submenú propio. */
export const DEVICE_CREDENTIALS_PERMISSION = "admin-employees-device-credentials";
export const newDeviceHref = `${DEVICES_PATH}?view_type=form`;
export const deviceHref = (id: string) => `${DEVICES_PATH}?id=${encodeURIComponent(id)}`;
export const editDeviceHref = (id: string) => `${deviceHref(id)}&view_type=form`;
/** PDF de la responsiva de una asignación (route handler que lo reenvía con la sesión). */
export const deviceWaiverPdfHref = (id: string, assignmentId: string) =>
  `${DEVICES_PATH}/${encodeURIComponent(id)}/assignments/${encodeURIComponent(assignmentId)}/waiver/pdf`;

/** Submenú Directorio (celular, extensión y correo de la empresa de cada empleado) y su sección de permisos. */
export const DIRECTORY_PATH = "/app/admin-employees/directory";
export const DIRECTORY_PERMISSION = "admin-employees-directory";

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

/** Submenú Constancias (lista y detalle; si llevan firmas, cada firmante firma también desde su portal). */
export const CERTIFICATES_PATH = "/app/admin-employees/certificates";
export const CERTIFICATES_PERMISSION = "admin-employees-certificates";
export const certificateHref = (id: string) => `${CERTIFICATES_PATH}/${encodeURIComponent(id)}`;
export const certificatePdfHref = (id: string) => `${certificateHref(id)}/pdf`;

/** Submenú Prenómina (vaciado de incidencias por periodo) y su sección de permisos. Operación: close. */
export const PREPAYROLL_PATH = "/app/admin-employees/prepayroll";
export const PREPAYROLL_PERMISSION = "admin-employees-prepayroll";
/** Descargas (route handlers que reenvían el .xlsx del API). */
export const prepayrollExcelHref = (periodId: string) => `${PREPAYROLL_PATH}/${encodeURIComponent(periodId)}/excel`;
export const prepayrollNomipaqHref = (periodId: string) => `${PREPAYROLL_PATH}/${encodeURIComponent(periodId)}/nomipaq`;

/** Submenú Estadísticas (panel de indicadores; solo lectura, solo totales) y su sección de permisos. */
export const STATISTICS_PATH = "/app/admin-employees/statistics";
export const STATISTICS_PERMISSION = "admin-employees-statistics";

/**
 * Submenú Vales de despensa (por periodo, con el detalle de cada empleado; solo lectura) y su sección de permisos. No
 * cuelga de BENEFITS_PATH: el menú marca por prefijo y se marcarían los dos.
 */
export const VOUCHERS_PATH = "/app/admin-employees/vouchers";
export const VOUCHERS_PERMISSION = "admin-employees-vouchers";
export const vouchersExcelHref = (periodId: string) => `${VOUCHERS_PATH}/${encodeURIComponent(periodId)}/excel`;

/** Submenú Bonos (bono de asistencia, bonos fijos y prima anual por periodo; solo lectura) y su sección de permisos. */
export const BENEFITS_PATH = "/app/admin-employees/benefits";
export const BENEFITS_PERMISSION = "admin-employees-benefits";
/** Descargas (route handlers que reenvían el .xlsx del API). */
export const attendanceBonusExcelHref = (periodId: string) => `${BENEFITS_PATH}/${encodeURIComponent(periodId)}/attendance-bonus`;
export const annualPremiumExcelHref = (periodId: string) => `${BENEFITS_PATH}/${encodeURIComponent(periodId)}/annual-premium`;
export const fixedBonusExcelHref = (periodId: string, bonusId: string) =>
  `${BENEFITS_PATH}/${encodeURIComponent(periodId)}/fixed-bonuses/${encodeURIComponent(bonusId)}`;
/** Pestaña de Configuración (?tab=). */
export const employeeConfigTabHref = (tab: string) => `${EMPLOYEE_CONFIG_PATH}?tab=${encodeURIComponent(tab)}`;
