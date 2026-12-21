# Prompt para el front: Bonos y vales

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Son tres cosas:

1. Dos pestañas nuevas en **Configuración** del módulo de empleados: **Vales** y **Bono de asistencia**.
2. Una pestaña nueva en Configuración, **Bonos fijos**: catálogo y empleados asignados.
3. Una pantalla nueva: `/app/admin-employees/benefits` ("Bonos y vales").

Reutiliza lo que ya existe:

- las pestañas de Configuración, como Prenómina, Penalizaciones o Constancias (formulario por sección; se guarda con `PATCH /tenant/admin-employees/settings` mandando la sección completa);
- el catálogo de Tipos de permiso (lista, modal de alta y edición, archivar);
- el buscador de empleados de Aprobadores;
- el selector de periodos y las descargas de Excel de la pantalla de Prenómina.

Usa server actions con `runAction` y `apiRequest`, `Field*` con `info`, modales, drawers, toasts, tablas y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`; los demás (404, 409) se muestran con su `message`.

**Mueve dinero:** muestra los montos siempre con formato de pesos (`$1,234.56`) y no hagas cálculos en el front: todo lo calcula el back.

## Qué es

- **Vales de despensa:** un monto por periodo de nómina. La frecuencia es la de Configuración → Periodos de nómina: si la empresa es catorcenal, el monto es por catorcena.
  - Los reciben todos los que **participan en los cálculos** (dados de alta y con "Participa en cálculos").
  - Se descuentan, en pesos fijos:
    - **por hora:** el retardo (1 h) y las horas de los permisos por horas;
    - **por día:** falta, permiso por día, incapacidad, día de castigo y, si se activa, vacaciones.
  - Salen de **la prenómina del periodo**, así que cuadran con lo que se paga.
  - Los días laborables en que el empleado todavía no entraba o no participaba también descuentan un día.
  - Las incidencias de periodos anteriores que llegan a esta prenómina (extemporáneas, o con la fecha de nómina movida) se descuentan aquí como **"Ajuste de periodos anteriores"**.
  - Nunca baja de $0.
  - **Monto especial:** a ciertos empleados se les puede poner otro monto. Sus descuentos van en proporción: con la mitad del monto, descuentan la mitad. Con monto 0 no reciben vales.
- **Bono de asistencia y puntualidad perfecta:** mensual (el mes cuyo último día cae dentro del periodo) o por periodo.
  - Lo gana quien no tuvo nada de lo marcado en "Lo quita" y checó con la anticipación del bono todos los días exigidos.
  - No se exigen los días en que nadie de la empresa checó (festivos o cierres).
  - Lo que no quita el bono (por ejemplo, vacaciones si se desmarca) tampoco se exige ese día.
- **Bonos fijos:** por ejemplo, "Responsabilidad de llaves" o "Apoyo de home office". Tienen un monto por periodo y se asignan a empleados, con un monto propio opcional y una ubicación si el bono la pide.
- **Vista previa y cierre:** mientras la prenómina del periodo está abierta, todo es una vista previa que cambia con las incidencias. **Al cerrar la prenómina se congela** y ya no cambia, aunque después se modifique la configuración.

## Permisos

- **Configuración** (pestañas Vales, Bono de asistencia y Bonos fijos): sección `admin-employees-config`, igual que las demás pestañas de Configuración.
- **Pantalla Bonos y vales:** sección `admin-employees-benefits`, solo `read` (ver y descargar).
- El admin creará el submenú con href `/app/admin-employees/benefits`.

## 1. Configuración → Vales

`GET /tenant/admin-employees/settings` ya trae `vouchers`:

```ts
type Vouchers = {
  enabled: boolean;      // switch "Pagar vales de despensa"
  amount: number;        // monto por periodo (GAMA: 540)
  dayDiscount: number;   // descuento por día (GAMA: 45)
  hourDiscount: number;  // descuento por hora (GAMA: 5.625)
  discounts: { late: boolean; absence: boolean; dayPermit: boolean; hourlyPermit: boolean; vacation: boolean; disability: boolean; penalty: boolean };
  employeeAmounts: { employeeId: string; amount: number }[]; // montos especiales
};
```

Formulario:

- Switch **"Pagar vales de despensa"**. Con el switch apagado, los demás campos se ven deshabilitados pero se guardan.
- **Monto por periodo**, con un `info` que muestre la frecuencia actual: "Por catorcena (Configuración → Periodos de nómina)".
- **Descuento por día** y **Descuento por hora**, en pesos, con hasta 3 decimales.
- **"Qué descuenta"**, con casillas:
  - Retardo (por hora)
  - Permiso por horas (por hora)
  - Falta (por día)
  - Permiso por día (por día)
  - Incapacidad (por día)
  - Día de castigo (por día)
  - Vacaciones (por día)
- **Montos especiales:** tabla con el empleado (buscador de empleados activos) y el monto, con agregar y quitar.
  - `info`: "Sus descuentos van en proporción a su monto. Con 0 no recibe vales."
- Guardar: `PATCH /settings { vouchers: {...completa} }`.
  - Un 400 con `field: 'vouchers.employeeAmounts'` va en la tabla de montos especiales.

## 2. Configuración → Bono de asistencia

`settings.attendanceBonus`:

```ts
type AttendanceBonus = {
  enabled: boolean;                  // switch "Pagar bono de asistencia y puntualidad perfecta"
  amount: number;                    // GAMA: 400
  frequency: 'monthly' | 'period';   // "Mensual" (por defecto) | "Por periodo de nómina"
  requiredDays: ('mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun')[]; // días en que debe checar (GAMA: lunes a viernes)
  lostBy: { absence: boolean; penalty: boolean; late: boolean; notEarly: boolean; vacation: boolean; disability: boolean; permit: boolean };
};
```

Formulario:

- Switch, **Monto** y **Periodicidad** (radio).
  - `info` de "Mensual": "Se paga en el periodo donde termina el mes".
- **Días en que debe checar:** casillas de lunes a domingo.
  - `info`: "Los días en que nadie de la empresa checó (festivos o cierres) no se exigen."
- **"Lo quita"**, con casillas:
  - Falta
  - Día de castigo
  - Retardo
  - Entrada sin la anticipación del bono (`notEarly`)
  - Vacaciones
  - Incapacidad
  - Permiso por día
- `info` general: "Lo que no lo quita tampoco se exige ese día (por ejemplo, si las vacaciones no lo quitan, ese día no necesita checar)."
- Guardar: `PATCH /settings { attendanceBonus: {...completa} }`.

## 3. Configuración → Bonos fijos

```
GET   /tenant/admin-employees/fixed-bonuses?active=true|false
POST  /tenant/admin-employees/fixed-bonuses               { name, amount, requiresLocation, active }
PATCH /tenant/admin-employees/fixed-bonuses/{id}          { name?, amount?, requiresLocation?, active? }   (archivar = active false)
PUT   /tenant/admin-employees/fixed-bonuses/{id}/assignments  { assignments: [{ employeeId, amount: number | null, location: string | null }] }
```

```ts
type FixedBonus = {
  id: string;
  name: string;
  amount: number;            // por periodo de nómina
  requiresLocation: boolean; // "Pide ubicación" (ej. llaves: qué bodega)
  active: boolean;
  assignments: {
    employeeId: string;
    employee: { id: string; employeeNumber: number; name: string; payrollKey: string | null } | null;
    amount: number | null;   // null = el monto del bono
    location: string | null;
  }[];
  createdAt: string;
  updatedAt: string;
};
```

- Lista como la de Tipos de permiso: nombre, monto, "Pide ubicación", número de asignados y activo. Alta y edición en un modal. 409 = "Ya existe un bono con ese nombre".
- **"Asignados"** (drawer por bono): tabla con el empleado (buscador de activos), el monto (vacío = el del bono; placeholder con el monto del bono) y la ubicación (obligatoria si `requiresLocation`).
  - Se guarda **la lista completa** con `PUT .../assignments`.
  - Si sale un 400, muestra el `message` arriba de la tabla.

## 4. Pantalla Bonos y vales (`/app/admin-employees/benefits`)

```
GET /tenant/admin-employees/benefits?year=2026                                   → periodos (igual que en Prenómina)
GET /tenant/admin-employees/benefits/{periodId}                                  → Benefits
GET /tenant/admin-employees/benefits/{periodId}/vouchers/excel                   → vales-2026-24.xlsx
GET /tenant/admin-employees/benefits/{periodId}/attendance-bonus/excel           → bono-asistencia-2026-24.xlsx
GET /tenant/admin-employees/benefits/{periodId}/fixed-bonuses/{bonusId}/excel    → bono-<nombre>-2026-24.xlsx
```

```ts
type BenefitEmployee = { id: string; employeeNumber: number; name: string; payrollKey: string | null };
type Benefits = {
  period: { id: string; year: number; number: number; startDate: string; endDate: string; status: 'open' | 'closed' };
  frozen: boolean;          // true = prenómina cerrada: congelado
  frozenAt: string | null;
  vouchers: null | {        // null = vales apagados en Configuración
    amount: number; dayDiscount: number; hourDiscount: number;
    rows: {
      employee: BenefitEmployee;
      base: number; special: boolean;
      notCountedDays: number; notCountedAmount: number;
      discountDays: number; discountHours: number; discountAmount: number;
      adjustmentAmount: number;
      details: { key: string; source: string; code: string; incidenceDate: string; payrollDate: string | null; unit: 'day' | 'hours'; quantity: number; amount: number; adjustment: boolean }[];
      total: number;
    }[];
    total: number;
  };
  attendanceBonus: null | { // null = apagado, o mensual y en este periodo no termina ningún mes
    frequency: 'monthly' | 'period'; from: string; to: string; label: string; // "Noviembre 2026" | "Periodo 24"
    complete: boolean;      // false = todavía faltan días del rango
    amount: number;
    rows: { employee: BenefitEmployee; won: boolean; amount: number; reasons: string[] }[];
    winners: number; total: number;
  };
  fixedBonuses: { bonusId: string; name: string; requiresLocation: boolean; rows: { employee: BenefitEmployee; location: string | null; amount: number }[]; total: number }[];
};
```

### Encabezado

- El mismo selector de año y periodo de Prenómina. Por defecto abre el actual.
- Badge del periodo:
  - **"Vista previa"** (ámbar) si `frozen` es false, con el texto "Cambia con las incidencias hasta cerrar la prenómina";
  - **"Congelado"** (gris) si es true, con la fecha `frozenAt`.
- Tarjetas con el total de vales, el total del bono de asistencia (con cuántos lo ganan) y el total de cada bono fijo.

### Pestaña Vales

- Si `vouchers` es null: estado vacío "Los vales están apagados" con un enlace a Configuración → Vales (si tiene permiso).
- Tabla con estas columnas:
  - No.
  - Empleado (con un chip "Monto especial" si `special`)
  - Monto
  - Días sin participar (y su descuento)
  - Descuento del periodo (días y horas)
  - Ajuste de periodos anteriores
  - **Total**, en negritas
- Renglón de total al final.
- Al expandir un renglón, ver `details`: clave, fecha de la incidencia, fecha de nómina, "1 día" o "1.5 h", el monto y un chip "Ajuste" si `adjustment`.
- Botón **Descargar Excel**.

### Pestaña Asistencia perfecta

- Si es null: "El bono está apagado" o, si está activo y es mensual, "En este periodo no termina ningún mes".
- Título con `label`. Si `complete` es false, aviso: "El mes todavía no termina: es una vista previa".
- Tabla: No., Empleado, Resultado ("Lo gana" en verde, con el monto; "No" en gris) y Motivo (`reasons`; si son muchos, muestra los primeros 3 y "+N").
- Filtro rápido: Todos / Lo ganan / No lo ganan.
- Botón **Descargar Excel**.

### Pestaña Bonos fijos

- Un bloque por bono: nombre, tabla con No., Empleado, Ubicación (solo si `requiresLocation`) y Monto, más el total y el botón **Descargar Excel**.
- Si no hay bonos: enlace a Configuración → Bonos fijos.

Las descargas son blobs con `Content-Disposition`, igual que la prenómina. El 409 del Excel de vales ("Los vales de despensa no están activos en Configuración") y el 404 del bono se muestran en un toast.

## Pruebas manuales

1. En Configuración → Vales, activa los vales con los valores de GAMA. Ponle a un empleado un monto especial de $270.
2. En Configuración → Bono de asistencia, actívalo por periodo.
3. En Bonos fijos, crea "Responsabilidad de llaves" ($300, pide ubicación). Asígnale dos empleados, uno con monto propio.
4. Con checadas de prueba (una con retardo, otra con anticipación), abre Bonos y vales del periodo actual. Revisa:
   - el retardo descuenta $5.63 de los vales;
   - el empleado especial tiene $270;
   - el bono lo gana quien checó con anticipación;
   - en el bono quedan los motivos de los demás.
5. En Prenómina, mueve el retardo a un día del siguiente periodo. En Bonos y vales ya no se descuenta en este periodo y en el siguiente sale como "Ajuste".
6. Regrésalo y cierra la prenómina. Bonos y vales queda "Congelado". Cambia el monto de vales en Configuración: el periodo cerrado no cambia.
7. Descarga los tres Excel.
