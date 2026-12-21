# Prompt para el front: Horarios de empleados (turno o personalizado, con historial)

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos.

Cambia cómo se asigna el horario a los empleados. Hasta ahora el empleado solo elegía un turno del catálogo. Ahora:

- **El turno es una plantilla.** El empleado **sigue un turno** (si se edita el turno, le cambia) **o tiene un horario personalizado** (solo suyo, no afecta a nadie).
- **El horario es obligatorio** para dar de alta a un empleado.
- **Los cambios aplican de hoy en adelante** y se pueden **programar** ("desde el lunes 04/01"). Lo pasado no cambia.
- **Las tolerancias son siempre las generales** (Configuración → Checador): el turno ya no tiene "Tolerancias propias".
- El horario va por día de la semana. Si alguien tiene dos horarios en la semana (L-M-V de 7 a 3, M-J en la tarde), se captura en un solo horario, cada día con su hora.

Reutiliza lo que ya existe:

- la tabla de días del modal de turno (Día, Trabaja, Entrada, Salida, Comida, Inicio, Fin, Horas, total por semana);
- el formulario y el detalle del empleado (pestaña Información laboral, tarjeta "Horario y checador");
- server actions con `runAction` y `apiRequest`, `Field*` con `info`, modales, toasts y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`; los demás (404, 409) se muestran con su `message`.

## Tipos

```ts
type ShiftDay = {
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  works: boolean;
  start: string | null; // HH:mm
  end: string | null;   // HH:mm (menor que start = cruza la medianoche)
  lunch: { start: string; end: string } | null;
};
type ShiftDayView = ShiftDay & { crossesMidnight: boolean; minutes: number };

type Shift = {
  id: string;
  name: string;
  days: ShiftDayView[];   // el horario vigente HOY
  weeklyHours: number;
  upcoming: { from: string; days: ShiftDayView[]; weeklyHours: number }[]; // cambios programados
  active: boolean;
  createdAt: string;
  updatedAt: string;
  // ya NO trae tolerances
};

type EmployeeSchedule = {
  from: string;                              // YYYY-MM-DD: desde cuándo
  shiftId: string | null;
  shift: { id: string; name: string } | null;
  custom: boolean;                           // true = personalizado
  days: ShiftDay[];                          // el horario de ese tramo
};

// En Employee (GET /employees y /employees/{id}) se agregan:
type EmployeeScheduleFields = {
  shiftId: string | null;            // turno del horario vigente hoy (null si es personalizado)
  schedule: EmployeeSchedule | null; // vigente hoy; null = sin horario
  schedules: EmployeeSchedule[];     // historial completo, incluidos los programados (from > hoy)
};
```

## 1. Configuración → Turnos

- **Quita "Tolerancias propias"** del modal (el switch y sus campos). Si se manda `tolerances`, el back lo ignora.
- **Alta:** igual que ahora, `POST /tenant/admin-employees/shifts { name, days, active }`.
- **Edición:** si cambian los días, pide **"¿Desde cuándo aplica?"** (fecha, por defecto hoy; no deja elegir antes de hoy) y manda `PATCH /shifts/{id} { days, from }`.
  - `info`: "Cambia el horario de todos los que siguen este turno desde esa fecha. Lo anterior no cambia. Los empleados con horario personalizado no cambian."
  - Si `from` es hoy: el día de hoy de quienes ya checaron se reclasifica con el horario nuevo.
  - Errores: `field: 'from'` ("Indica desde qué fecha aplica el horario nuevo", "El cambio de horario aplica de hoy en adelante").
  - Cambiar solo nombre o activo no pide fecha (no mandes `from`; si lo mandas sin `days`, el back responde 400).
- **Lista y detalle:** si `upcoming` trae algo, muestra un aviso "Cambio programado desde el 04/01/2027" y permite ver ese horario (solo lectura).
  - Para cancelar un cambio programado del turno, se guarda otro cambio con la fecha de hoy y el horario actual.

## 2. Alta de empleado: horario obligatorio

En el formulario, sección **Horario** (obligatoria), con un selector de dos opciones:

- **Turno:** select con los turnos activos (`GET /employees/form-options` → `shifts`). Al elegir uno, muestra su tabla de días en solo lectura.
- **Personalizado:** la misma tabla de días del modal de turno, editable, con el total de horas por semana.
  - Botón **"Copiar a…"** en cada día: copia entrada, salida y comida a los días que se marquen. Así se captura rápido un horario como L-M-V de 7 a 3 y M-J de 2 a 10.
  - Botón **"Partir de un turno"**: llena la tabla con los días de un turno para ajustarla.

Body de `POST /tenant/admin-employees/employees`:

- con turno: `{ ..., shiftId: '<id>', customDays: null }`;
- personalizado: `{ ..., shiftId: null, customDays: ShiftDay[] }`.

El horario aplica desde la fecha de ingreso. Errores:

- `field: 'shiftId'`: "Asígnale un horario: elige un turno o captura un horario personalizado" (o "no los dos");
- `field: 'customDays'`: va en la tabla (ej. "El horario debe tener al menos un día laborable", "La comida debe quedar dentro del horario…").

## 3. Edición: cambiar o programar el horario

En la edición del empleado **ya no se cambia el horario en el formulario general** (no mandes `shiftId` ni `customDays` en el `PATCH`). Va en su propio bloque, en la tarjeta **"Horario y checador"** del detalle (pestaña Información laboral):

- **Horario vigente:** "Sigue el turno **Oficina**" o "**Horario personalizado**", desde `schedule.from`, con la tabla de días (solo lectura) y el total por semana.
- Botón **"Cambiar horario"** (solo si puede editar el campo Horario): modal con
  - **"¿Desde cuándo?"**: fecha, por defecto hoy, mínimo hoy. `info`: "Lo anterior no cambia. Si es hoy y ya checó, el día de hoy se recalcula con el horario nuevo.";
  - Turno o Personalizado, igual que en el alta ("Personalizar" puede partir del horario vigente);
  - `PUT /tenant/admin-employees/employees/{id}/schedule { from, shiftId, days }` (exactamente uno de `shiftId` o `days`; el otro en null).
  - Responde el empleado actualizado. Si el horario es igual al vigente, no cambia nada.
  - Errores: `field: 'from'`, `field: 'shiftId'` o `field: 'days'`.
- **Cambios programados** (`schedules` con `from` mayor que hoy): lista "Desde el 04/01/2027: Turno Temprano" con botón **Cancelar** → `DELETE /employees/{id}/schedule/{from}`. 409 = ya está vigente.
- **Historial** (colapsable): los tramos anteriores, con su fecha y su turno o "Personalizado".

Los datos de GAMA que se ven hoy en la tarjeta (Entrada oficina, Salida oficina, Entrada y salida comedor, Entrada y salida sabatina) salen ahora de `schedule.days`: muestra la tabla por día en lugar de esos campos fijos.

## 4. Lista de empleados: aviso de "sin horario"

- `GET /employees` trae `dataExtra.withoutSchedule` (activos sin horario).
- Si es mayor que 0, muestra un aviso arriba de la lista: "**N empleados sin horario**: no generan faltas ni cuentan en prenómina, vales ni bonos hasta que se les asigne uno." Con un enlace "Ver" que filtra con `?withoutSchedule=true`.
- En cada fila con `schedule === null`, un chip **"Sin horario"** (ámbar).
- Agrega el filtro "Sin horario" a los filtros de la lista.

## 5. Permisos y carga masiva

- El campo de permisos `shiftId` ahora se llama **"Horario (turno o personalizado)"** (viene del catálogo del back; no hay que cambiar nada).
  - Oculto: `schedule` viene en null y `schedules` vacío.
  - Solo lectura: el botón "Cambiar horario" no se muestra.
- **Carga masiva:** la columna **Turno** ahora es obligatoria (el horario personalizado se captura después, en la ficha). El back marca el error en esa columna.
- `GET /employees/{id}` y la lista traen los campos nuevos. El `shiftId` del empleado sigue existiendo (turno vigente hoy) para lo que ya lo use.

## Pruebas manuales

1. En Turnos, abre un turno: ya no aparece "Tolerancias propias". Cambia la salida y guarda con "desde" en una fecha futura: hoy sigue igual y aparece "Cambio programado".
2. Da de alta un empleado sin horario: no deja guardar. Dalo de alta con un horario personalizado L-M-V de 7 a 3 y M-J de 2 a 10, usando "Copiar a…".
3. En su ficha, "Cambiar horario" desde hoy a un turno: el historial muestra los dos tramos.
4. Programa otro cambio para el lunes siguiente y luego cancélalo.
5. Edita el turno que sigue con "desde hoy": el horario vigente del empleado cambia; un empleado con horario personalizado no.
6. En la lista, un empleado antiguo sin turno sale con el chip "Sin horario" y en el aviso.
