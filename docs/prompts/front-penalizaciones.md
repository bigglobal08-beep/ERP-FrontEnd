# Prompt para el front: Penalizaciones (RH, portal, configuración y expediente)

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Son cinco partes:
1. **Configuración → Penalizaciones**: días de castigo y regla de retardos.
2. **Pantalla de RH** `/app/admin-employees/penalties`: pendientes de penalizar, crear, firmas, negativa, PDF y cancelar.
3. **Portal del firmante**: empleado, líder y RH firman desde su sesión, sin orden.
4. **Faltas**: chip de penalización y bloqueo de "Justificar" y "Cancelar".
5. **Expediente**: el PDF firmado aparece en "Documentos generados" (ya existe por las actas; solo cambia el enlace).

Reutiliza lo que ya existe:
- la pantalla de Actas de inasistencia (`front-actas-inasistencia.md`): tarjetas de firma, modal "Firmar aquí" con canvas, negativa, PDF, historial y la bandeja del portal. Las penalizaciones funcionan igual, sin testigos ni audiencia;
- la lista y filtros de Incapacidades y Horas extras;
- el selector de días (calendario) que ya usan Vacaciones o Permisos.

Usa server actions con `runAction` y `apiRequest`, `Field*` con `info`, modales, drawers, toasts, tablas y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Paginados con `total`, `page` y `limit` en la raíz. Errores de validación en `error: [{ field, message }]` (campos `absenceIds`, `lateDates`, `days`, `secret`, `signerId`, `signature`). NIP equivocado = **400 en `secret`**, no 401. Los demás errores se muestran con su `message`.

## Qué es

- **Solo RH las crea**, eligiendo de la lista de **pendientes de penalizar**. Dos tipos:
  - **Por faltas** (`absences`): una o varias faltas injustificadas del empleado. Tengan acta o no (el acta es un registro aparte); solo no entran las que tienen un **acta abierta**.
  - **Por retardos** (`lates`): por periodo de calendario (Configuración, por defecto trimestre: ene-mar, abr-jun...). La **primera** penalización del periodo es con 3 retardos; **las siguientes** del mismo periodo, con 1 cada una (configurable).
- Cada penalización lleva **días de castigo** (Configuración, 1 por defecto) que elige RH: días que el empleado trabaja según su turno, de hoy en adelante, no festivos, con la prenómina abierta y sin falta, permiso, vacaciones ni incapacidad. Esos días son "falta por penalización" y ya no generan falta (si el empleado checa, la checada solo queda registrada).
- **Cuenta desde que se crea.** Sus faltas quedan **penalizadas**: no se justifican ni se cancelan mientras exista.
- **Firman** empleado, líder y RH, **sin orden**, desde su portal o en la sesión de RH. Si el empleado no quiere, RH **asienta su negativa**.
- Con todas las firmas (o la negativa del empleado y las demás) pasa a **Firmada**: se genera el PDF con el formato "Penalizaciones" de Configuración → Formatos y va al **expediente** del empleado.
- **Cancelar**: RH, con motivo, mientras la prenómina de sus días de castigo siga abierta. Las faltas dejan de estar penalizadas, los días vuelven a ser normales y el PDF sale del expediente.
- **Avisos:** al crearla, a cada firmante le llega un aviso a la campana (`kind: 'signature'`, `ref.type: 'penalty'`, `slot: null`). Al cancelarla, el empleado recibe uno `kind: 'result'` "Penalización cancelada".

Estados (`status`) y su badge: `pendingSignatures` "Pendiente de firmas" (amarillo), `signed` "Firmada" (verde), `cancelled` "Cancelada" (gris). Tipo (`type`): `absences` "Por faltas", `lates` "Por retardos".

## La vista de cada penalización

```ts
type Ref = { id: string; employeeNumber: number; name: string };
type PenaltySlot = {
  id: string;
  role: 'employee' | 'leader' | 'doh';
  label: string;             // "Empleado", "Jefe inmediato", "Recursos Humanos"
  assignedTo: Ref | null;    // empleado
  candidates: Ref[];         // líder y RH: quiénes pueden firmar (solo mientras falta esa firma)
  signedBy: { id: string; employeeNumber: number; name: string; position: string | null } | null;
  signatureUrl: string | null;
  signedAt: string | null;
  refused: boolean;          // solo empleado
  done: boolean;
};
type Penalty = {
  id: string;
  employee: Ref;
  department: { id: string; name: string } | null;
  employeeName: string;
  employeePosition: string | null;
  type: 'absences' | 'lates';
  absences: { id: string; date: string }[];   // type absences
  lateDates: string[];                         // type lates
  latePeriod: { start: string; end: string } | null;
  days: string[];                              // días de castigo
  reason: string;
  notes: string | null;
  signatures: PenaltySlot[];
  status: 'pendingSignatures' | 'signed' | 'cancelled';
  signedAt: string | null;
  hasDocument: boolean;
  periodClosed: boolean;     // la prenómina de algún día de castigo ya se cerró: ya no se cancela
  cancellation: { userId: string | null; name: string; reason: string; at: string } | null;
  history: { userId: string | null; name: string; action: string; detail: string | null; at: string }[];
  createdBy: { userId: string | null; name: string };
  createdAt: string;
  updatedAt: string;
};
```

Historial (`action`): `created` "Penalización creada", `signed` "Firma", `refused` "Se negó a firmar", `refusalUndone` "Negativa quitada", `completed` "Firmaron todos", `cancelled` "Cancelada". Muestra `detail` (ej. "Jefe inmediato: Luis Mora (desde su portal)") y `name`.

## 1. Configuración → Penalizaciones

Nueva sección en Configuración (campo de permiso `penalties` de `admin-employees-config`), con `PATCH /tenant/admin-employees/settings { penalties }` (la sección completa):

```ts
penalties: { days: number; lates: { count: number; periodMonths: 1 | 2 | 3 | 4 | 6 | 12; thenEach: number } }
```

- **Días de castigo por penalización** (`days`, 1 a 30). Info: "Cuántos días de castigo lleva cada penalización; RH elige las fechas".
- **Retardos para la primera penalización del periodo** (`lates.count`, 1 a 30).
- **Periodo** (`lates.periodMonths`): select Mensual (1), Bimestral (2), Trimestral (3), Cuatrimestral (4), Semestral (6), Anual (12). Info: "Periodos de calendario: trimestral = ene-mar, abr-jun, jul-sep, oct-dic".
- **Retardos para las siguientes del mismo periodo** (`lates.thenEach`, 1 a 30).
- Texto de ayuda con el ejemplo armado: "Con 3 retardos en el trimestre se genera la primera penalización; después, cada retardo más en el mismo trimestre es otra".
- En **Aprobadores**, el tipo **Penalizaciones** ya existe: ahí se configura quién firma como RH y quién autoriza a los líderes.

## 2. Pantalla `/app/admin-employees/penalties`

Sección de permisos `admin-employees-penalties`: `read` (lista, pendientes, detalle y PDF), `create` (crear), `update` (firmas y negativa), `delete` (cancelar). El admin creará el submenú con href `/app/admin-employees/penalties`.

Dos pestañas: **Pendientes de penalizar** y **Penalizaciones**.

### Pestaña "Pendientes de penalizar"

`GET /tenant/admin-employees/penalties/candidates?from=&to=&employeeId=&departmentId=` (from y to obligatorios, hasta 366 días; por defecto el trimestre actual).

```ts
type Candidates = {
  absences: { employee: Ref; absences: { id: string; date: string; act: { id: string; status: string } | null }[] }[];
  lates: {
    employee: Ref;
    period: { start: string; end: string };
    penalties: number;   // cuántas penalizaciones por retardos ya lleva ese periodo
    required: number;    // cuántos retardos pide la siguiente
    dates: string[];     // retardos sin penalizar
    ready: boolean;      // ya junta los suficientes
    suggested: string[]; // los primeros `required` (los más antiguos)
  }[];
};
```

- **Faltas injustificadas**: una tarjeta por empleado con sus faltas (fecha y, si tiene, chip "Acta: <estado>" con enlace). Checkbox por falta y botón **"Penalizar"** con las marcadas (abre el modal de crear con tipo "Por faltas" y esas faltas).
- **Retardos**: una fila por empleado y periodo: periodo (DD/MM/AAAA – DD/MM/AAAA), retardos sin penalizar (chips con fecha), "Lleva N penalizaciones en el periodo" y "La siguiente es con N retardos". Si `ready`, botón **"Penalizar"** que abre el modal con tipo "Por retardos" y `suggested` preseleccionados (RH puede cambiar cuáles, pero deben ser exactamente `required`). Si no, texto gris "Le faltan X retardos".

### Modal "Crear penalización" (con `create`)

- Empleado (fijo si viene de pendientes) y tipo.
- **Faltas** (checkbox de sus faltas pendientes) o **Retardos** (checkbox de sus retardos del periodo).
- **Días de castigo**: calendario con exactamente `settings.penalties.days` días; deshabilita fines de semana o días que no le tocan según su turno si el front ya tiene el turno (el back valida todo y responde en `days` con el día que falla, ej. "El 12/12/2026 no le toca trabajar según su turno").
- **Motivo** (opcional; placeholder: "Si lo dejas vacío se arma con las fechas") y **Observaciones** (opcional).
- `POST /tenant/admin-employees/penalties { employeeId, type, absenceIds | lateDates, days, reason?, notes? }`.
- Respuestas: 400 en `absenceIds`, `lateDates` o `days` (muéstralo en su campo); 400 sin campo si falta configurar líder o RH en Aprobadores → Penalizaciones; 409 si una falta, retardo o día ya está en otra penalización, o una falta tiene acta abierta (recarga los pendientes).
- Al crear: toast "Penalización creada" y abre su detalle.

### Pestaña "Penalizaciones"

`GET /tenant/admin-employees/penalties?page=&limit=&from=&to=&employeeId=&departmentId=&type=&status=` (from y to por día de creación).

Columnas: No., Empleado, Departamento, Tipo, Faltas o retardos (fechas), Días de castigo, Firmas ("2 de 3", contando `done`), Estado (badge) y Creada.

### Detalle (página o drawer ancho)

1. **Encabezado:** empleado, puesto, departamento, tipo, badge y **"Ver PDF"** (`GET /:id/pdf`, `application/pdf`; borrador mientras faltan firmas).
2. **Datos:** faltas (con enlace a cada una en Faltas) o retardos con su periodo, días de castigo, motivo y observaciones.
3. **Firmas:** igual que en Actas (tarjetas, "Pendiente: puede firmar desde su portal", botón **"Firmar aquí"** con selector de `candidates`, NIP y canvas si responde 400 en `signature`). `POST /:id/signatures/{slotId}/sign { signerId?, secret, signature? }`. En la casilla del empleado: **"Se negó a firmar"** (`POST /:id/refusal`) y **"Quitar negativa"** (`DELETE /:id/refusal`).
4. **Historial**.
5. **Cancelar** (con `delete`, si no está cancelada y `periodClosed` es false): `DELETE /:id { reason }` con motivo obligatorio. Confirmación: "Las faltas dejan de estar penalizadas, los días de castigo vuelven a ser normales y el PDF sale del expediente".

## 3. Portal: firmar mi penalización

Junto a "Por firmar" de permisos, vacaciones, horas extras y actas:

- `GET /tenant/me/penalties/to-sign`: las que me toca firmar; cada una es `Penalty` más `canSign: { slotId, label } | null`. Texto: "Penalización de <employeeName> — <reason> — castigo: <days> — firmas como <canSign.label>".
- `GET /tenant/me/penalties/{id}` (404 si no estoy en ella; ahí lleva el aviso de la campana con `ref.type === 'penalty'`) y `GET /tenant/me/penalties/{id}/pdf` (botón "Leer penalización").
- **"Firmar"** (solo con `canSign`): NIP o contraseña → `POST /tenant/me/penalties/{id}/sign { secret }`, con su firma guardada. 409 "Primero guarda tu firma en tu perfil" lleva al canvas de su perfil; 400 en `secret` = NIP incorrecto; 429 = bloqueado 15 min; los demás 409 ("Ya firmaste esta penalización", "No te toca firmar esta penalización", "Se asentó que te negaste a firmar: pide a RH que quite la negativa") con su `message`.

## 4. Faltas

- `GET /tenant/admin-employees/absences` trae en cada falta `penalty: { id, status } | null`.
- Chip **"Penalizada"** con enlace a la penalización.
- Con `penalty`, deshabilita **"Justificar"** y **"Cancelar"** con el tooltip "La falta está en una penalización: para cambiarla, primero cancela la penalización" (el back responde 409).
- En el resumen del proceso del día, `summary.skipped.penalty` = empleados con día de castigo: etiqueta "Día de castigo".
- En el detalle de un acta de inasistencia, si la falta está penalizada, la determinación "Justificada" responde 409 con ese mismo mensaje.

## 5. Expediente

En "Documentos generados" (`dataExtra.generated`) ahora también llegan las penalizaciones firmadas: `source.type === 'penalty'`, título como "Penalización - faltas del 07/12/2026 y 08/12/2026 (castigo: 14/12/2026)" y fecha del día en que quedó firmada. El enlace "Ver penalización" lleva a `/app/admin-employees/penalties/{source.id}` (solo con permiso `read` de penalizaciones).

## Pruebas manuales

1. Configuración → Penalizaciones: 1 día, 3 retardos, trimestral, 1. En Aprobadores → Penalizaciones, quien firma por RH.
2. Procesa en Faltas dos días en que un empleado no checó. En Pendientes aparecen sus 2 faltas.
3. Levanta un acta en una de ellas: esa falta desaparece de Pendientes. Cancela el acta: vuelve.
4. Crea la penalización con las 2 faltas y un sábado como día de castigo: error en el calendario. Con un día hábil: se crea. En Faltas, las dos salen "Penalizada" y "Justificar" está deshabilitado.
5. Entra al portal como RH: la campana avisa y la penalización está en "Por firmar". Firma. Luego firma el líder con "Firmar aquí" y al final el empleado desde su portal: pasa a "Firmada" y el PDF aparece en su expediente.
6. Agrega 4 checadas manuales tarde a otro empleado en el mismo trimestre: en Pendientes sale "La siguiente es con 3 retardos" con los 3 primeros sugeridos. Crea la penalización; después la fila dice "La siguiente es con 1 retardo".
7. Intenta otra penalización con el mismo día de castigo: 409.
8. Asienta la negativa del empleado en una penalización y firma líder y RH: queda "Firmada".
9. Cancela una penalización firmada: las faltas dejan de estar penalizadas, se pueden justificar y el PDF sale del expediente.
