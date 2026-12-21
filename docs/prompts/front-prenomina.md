# Prompt para el front: Prenómina

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Es una pantalla nueva de RH: `/app/admin-employees/prepayroll`.

Reutiliza lo que ya existe:
- la lista y los filtros de Faltas, Incapacidades y Horas extras;
- el selector de periodos de Configuración → Periodos;
- los botones de descarga de Excel de Empleados (plantilla de carga masiva).

Usa server actions con `runAction` y `apiRequest`, `Field*` con `info`, modales, drawers, toasts, tablas y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Errores de validación en `error: [{ field, message }]` (aquí solo `payrollDate`). Los demás errores (404, 409) se muestran con su `message`.

## Qué es

- La prenómina es el **vaciado de todas las incidencias de un periodo de nómina**: un renglón por incidencia y por día. Las claves (1RET, 1FINJ, VAC…) las pone el back con Configuración → Prenómina; el front no calcula nada.
- Entran: retardos, faltas, permisos (por horas = horas RET; por día = un renglón por cada día que le tocaba trabajar), vacaciones, festivos a cuenta de vacaciones, incapacidades (la clave es el folio CITT), días de castigo y horas extras. Solo de empleados dados de alta (hasta el día de su baja) y que participan en los cálculos.
- **Fecha de nómina** (`payrollDate`): el día en que se paga. Llega con la fecha de la incidencia y RH la puede cambiar, **incluso a otro periodo abierto posterior** (el renglón se va a esa prenómina). Nunca a un periodo cerrado ni anterior al de la incidencia.
- **Regla:** una persona no puede tener dos incidencias con la misma fecha de nómina. Si pasa (ej. un retardo y un permiso por horas el mismo día), los renglones salen marcados como **choque** y RH cambia la fecha de uno.
- **Extemporánea:** incidencia con fecha de un periodo ya cerrado que no salió en esa prenómina (se capturó o se autorizó después). Llega a la primera prenómina abierta **sin fecha de nómina**: RH se la pone.
- **Pendiente:** le falta una firma (permiso o vacaciones sin el líder; horas extras sin validar por RH). Se ve para que quien revisa avise a quien tiene que firmar, pero **no lleva fecha, no se exporta y no impide cerrar**. Si se autoriza después del cierre, entra como extemporánea en la siguiente.
- **Cerrar:** solo si no hay renglones sin fecha ni choques. La prenómina se congela y el periodo queda cerrado: **no se reabre**. Todos los módulos ya bloquean lo que cae en un periodo cerrado.
- **Pasar a otra prenómina:** en una cerrada, RH puede sacar un renglón y mandarlo a una abierta poniéndole una fecha de nómina de ella (queda registrado en "Pasadas a otra prenómina").

## Permisos

Sección `admin-employees-prepayroll`:
- `read`: ver la prenómina y descargar los Excel;
- `update`: cambiar la fecha de nómina y pasar renglones;
- operación `close` ("Cerrar la prenómina", acción `update`): el botón **Cerrar**. Usa el helper de operaciones que ya tienes (como "Confirmar" de facturas).

El admin creará el submenú con href `/app/admin-employees/prepayroll`.

## Endpoints

```
GET    /tenant/admin-employees/prepayroll?year=2026                    → periodos del año
GET    /tenant/admin-employees/prepayroll/{periodId}?employeeId=&departmentId=&source=&onlyIssues=&search=
PATCH  /tenant/admin-employees/prepayroll/{periodId}/payroll-date     { key, payrollDate | null }
POST   /tenant/admin-employees/prepayroll/{periodId}/close
POST   /tenant/admin-employees/prepayroll/{periodId}/transfer         { key, payrollDate }
GET    /tenant/admin-employees/prepayroll/{periodId}/excel            → .xlsx
GET    /tenant/admin-employees/prepayroll/{periodId}/nomipaq          → .xlsx
```

`PATCH`, `close` y `transfer` responden la prenómina completa del periodo (`Prepayroll`): reemplaza la que tienes en pantalla.

```ts
type PeriodRef = { id: string; year: number; number: number };
type PrepayrollPeriod = PeriodRef & {
  startDate: string; endDate: string; days: number; frequency: string;
  status: 'open' | 'closed'; closedAt: string | null; isCurrent: boolean;
  pendingLeft: number | null; // pendientes que quedaron fuera al cerrar
};
type PrepayrollRow = {
  key: string;                // identifica el renglón; se manda tal cual en PATCH y transfer
  source: 'late' | 'absence' | 'permit' | 'vacation' | 'holiday' | 'disability' | 'penalty' | 'overtime';
  sourceId: string;
  employeeId: string;
  employee: { id: string; employeeNumber: number; name: string; payrollKey: string | null };
  department: { id: string; name: string } | null;
  incidenceDate: string;      // YYYY-MM-DD
  payrollDate: string | null; // fecha de nómina
  code: string;               // clave: 1RET, 1.5RET, 1FINJ, 1PSS, 1CAST, VAC, 2HE, folio CITT…
  hours: number;
  detail: string;             // "Retardo de 15 min", "Permiso: Enfermedad", "Incapacidad (folio AB123456)"…
  pending: boolean;
  extemporaneous: boolean;
  originPeriod: PeriodRef | null; // periodo de la incidencia si no es este
  dateChanged: boolean;       // RH le cambió la fecha
  issues: ('missingDate' | 'conflict')[]; // vacío en las cerradas
};
type Prepayroll = {
  period: PeriodRef & { startDate: string; endDate: string; status: 'open' | 'closed' };
  rows: PrepayrollRow[];      // ya filtrados por la query
  summary: { rows: number; employees: number; pending: number; extemporaneous: number; missingDate: number; conflicts: number }; // de toda la prenómina, sin filtros
  canClose: boolean;
  closedAt: string | null;
  closedBy: { userId: string | null; name: string } | null;
  transferred: { key: string; employeeId: string; incidenceDate: string; code: string; payrollDate: string; toPeriod: PeriodRef; by: { userId: string | null; name: string }; at: string }[];
};
```

Etiquetas de `source`: `late` "Retardo", `absence` "Falta", `permit` "Permiso", `vacation` "Vacaciones", `holiday` "Festivo a cuenta de vacaciones", `disability` "Incapacidad", `penalty` "Día de castigo", `overtime` "Horas extras".

## Pantalla

### Selector de periodo

- Arriba: selector de año y lista de periodos (`GET ?year=`): "Periodo 25 · 07/12/2026 – 20/12/2026", con badge **Abierta** (verde) o **Cerrada** (gris) y "Actual" si `isCurrent`. Por defecto abre el actual.
- En una cerrada con `pendingLeft > 0`, texto gris: "N pendientes de firma quedaron fuera; si se autorizan entran como extemporáneas en la siguiente".

### Resumen y acciones

- Tarjetas con `summary`: Renglones, Empleados, Pendientes, Extemporáneas, **Sin fecha** y **Choques** (estas dos en rojo cuando son > 0; al hacer clic filtran con `onlyIssues=true`).
- Botones: **Descargar Excel** (`/excel`), **Plantilla NOMIPAQ** (`/nomipaq`) y **Cerrar prenómina** (solo abierta, con la operación `close`).
- **Cerrar:** deshabilitado si `canClose` es false, con tooltip "Resuelve los renglones sin fecha y los choques". Confirmación: "La prenómina del periodo N se congela y ya no se puede reabrir. Lo que se capture después con fecha de este periodo entrará como extemporáneo en la siguiente. Hay X pendientes de firma que quedarán fuera." Si el back responde 409, muestra su `message` y recarga.

### Filtros

Empleado (buscador), departamento, tipo de incidencia (`source`), "Solo por resolver" (`onlyIssues`) y búsqueda por nombre o número (`search`). Mándalos al back; no filtres en el front.

### Tabla

Columnas: No., Empleado, Departamento, Incidencia (etiqueta + `detail`), Clave, Horas, Fecha de la incidencia, **Fecha de nómina**, Estado.

- Agrupa visualmente por empleado (los renglones ya vienen ordenados por número y fecha).
- **Resalta los renglones con `issues`:** `conflict` en rojo claro con la etiqueta "Fecha repetida"; `missingDate` en ámbar con "Sin fecha de nómina".
- Estado (chips): "Pendiente de firma" (amarillo; tooltip "Avisa a quien le falta firmar"), "Extemporánea · periodo N" (morado, si `extemporaneous`), "Fecha cambiada" (azul, si `dateChanged`), "De periodo N" (gris, si `originPeriod` y no es extemporánea: se movió a este periodo).
- **Fecha de nómina** (abierta, con `update`, renglón no pendiente): editable con un date picker en la celda o un modal "Cambiar fecha de nómina":
  - Info: "Puede ser de este periodo o de uno abierto posterior; la persona no puede tener otra incidencia ese día."
  - `PATCH /payroll-date { key, payrollDate }`. 400 → error en el campo; 409 → toast con el `message` (ej. "Ana Prueba ya tiene otra incidencia con fecha de nómina 30/11/2026 (1FINJ): elige otro día").
  - Si la nueva fecha es de otro periodo, el renglón desaparece de esta tabla (la respuesta ya no lo trae): toast "La incidencia pasó al periodo N".
  - Opción **"Regresar a la fecha de la incidencia"** (solo si `dateChanged`): `payrollDate: null`.
- En pendientes la celda muestra "—" con tooltip "Lleva fecha cuando se autorice".

### Prenómina cerrada

- Tabla de solo lectura (sin `issues`).
- Por renglón, con `update`: **"Pasar a otra prenómina"** → modal con fecha de nómina (de una prenómina abierta) → `POST /transfer { key, payrollDate }`. Errores igual que en la fecha de nómina; 404 "La incidencia no está en esta prenómina"; 409 si la incidencia ya no existe.
- Sección plegable **"Pasadas a otra prenómina"** con `transferred`: empleado (búscalo por `employeeId` en tu lista o muestra solo la clave), clave, fecha de la incidencia, a qué periodo y fecha, quién y cuándo.

## Descargas

Las dos rutas regresan el `.xlsx` con `Content-Disposition` (`prenomina-2026-25.xlsx` y `nomipaq-2026-25.xlsx`). Descárgalas como blob (igual que la plantilla de empleados). Se pueden bajar con la prenómina abierta (vista previa) o cerrada.

- **Excel de prenómina:** un renglón por incidencia (sin pendientes) con fecha de nómina y observación.
- **Plantilla NOMIPAQ:** empleado × día del periodo, con la clave en el día de su fecha de nómina, "suma" y "horas en descuento". Lo que no tiene fecha o choca va en la hoja "Revisar".

## Pruebas manuales

1. Genera los periodos del año en Configuración. Captura a un empleado una falta, un retardo y un permiso por horas autorizado el mismo día que el retardo.
2. Abre la prenómina del periodo: el retardo y el permiso salen en rojo "Fecha repetida"; Cerrar está deshabilitado.
3. Intenta poner al permiso la fecha de la falta: toast con el 409. Ponle el día siguiente: los choques desaparecen.
4. Mueve el retardo a un día del siguiente periodo: desaparece; en el siguiente periodo sale con "De periodo N". Regrésalo con "Regresar a la fecha de la incidencia".
5. Crea un permiso por día sin firma del líder: sale "Pendiente de firma" y no impide cerrar.
6. Cierra: queda "Cerrada" y ya no se edita. El líder autoriza el permiso pendiente: aparece en el siguiente periodo como "Extemporánea", sin fecha y en ámbar; ponle fecha.
7. En la cerrada, pasa la falta a la abierta: sale en "Pasadas a otra prenómina" y aparece en la abierta como extemporánea con esa fecha.
8. Descarga el Excel y la plantilla NOMIPAQ y revisa que cada clave caiga en su día.
