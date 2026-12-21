# Prompt para el front: Constancias (RH, portal, configuración y expediente)

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Son cinco partes:
1. **Configuración → Constancias**: switch "Lleva firmas", número de testigos y catálogo de artículos del reglamento.
2. **Pantalla de RH** `/app/admin-employees/certificates`: lista, crear, firmas, negativa, PDF y cancelar.
3. **Portal del firmante**: empleado, testigos, líder y RH firman desde su sesión, sin orden.
4. **Faltas**: etiqueta del resumen para los días de suspensión.
5. **Expediente**: el PDF de la constancia aparece en "Documentos generados" (ya existe; solo cambia el enlace).

Reutiliza lo que ya existe:
- la pantalla de Penalizaciones (`front-penalizaciones.md`) y la de Actas (`front-actas-inasistencia.md`): tarjetas de firma, modal "Firmar aquí" con canvas, negativa, PDF, historial, bandeja del portal y selector de testigos. Las constancias funcionan igual, pero **pueden no llevar firmas** (según la configuración);
- la lista y los filtros de Incapacidades y Horas extras;
- el selector de días (calendario) de Penalizaciones.

Usa server actions con `runAction` y `apiRequest`, `Field*` con `info`, modales, drawers, toasts, tablas y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Paginados con `total`, `page` y `limit` en la raíz. Errores de validación en `error: [{ field, message }]` (campos `eventDate`, `eventTime`, `place`, `facts`, `article`, `involvedIds`, `backgroundIds`, `witnessIds`, `sanction.amount`, `sanction.discountFrom`, `sanction.days`, `sanction.paid`, `secret`, `signerId`, `signature`). NIP equivocado = **400 en `secret`**, no 401. Los demás errores se muestran con su `message`.

## Qué es

- Una **constancia** es un registro disciplinario de unos hechos. **Solo RH las crea.**
- Lleva fecha y hora de los hechos, lugar, qué pasó, el artículo del reglamento (del catálogo de Configuración), otros empleados involucrados, los **antecedentes** (constancias anteriores del mismo empleado) y una **sanción**:
  - **Sin sanción** (`none`).
  - **Descuento** (`discount`): un monto en pesos, **del bono** (`bonus`) o **del sueldo** (`salary`). Solo queda registrado; Prenómina lo tomará en el periodo del día en que se creó la constancia (`payrollDate`).
  - **Días de suspensión** (`days`): fechas que elige RH, con un switch **"Con goce de sueldo"** (`paid`). Deben ser días que el empleado trabaja según su turno, de hoy en adelante, no festivos, con la prenómina abierta y sin falta, permiso, vacaciones, incapacidad ni día de castigo. Esos días ya no generan falta (si el empleado checa, la checada solo queda registrada).
- **Cuenta desde que se crea. No se edita**: si hay un error, se cancela y se crea otra.
- **Firmas**, según el switch "Lleva firmas" de Configuración (se toma al crearla, `requireSignatures`):
  - **Con firmas**: firman empleado, testigos (los elige RH al crearla), líder y RH (Aprobadores → Constancias), **sin orden**, desde su portal o en la sesión de RH. Si el empleado no quiere, RH **asienta su negativa**. Con todas pasa a **Completa** y el PDF va al **expediente**.
  - **Sin firmas**: nace **Completa** y su PDF va directo al expediente. No hay casillas, ni avisos, ni botones de firma.
- **Cancelar**: RH, con motivo, mientras la prenómina de sus días de suspensión y de su `payrollDate` siga abierta. Los días vuelven a ser normales, el descuento ya no aplica y el PDF sale del expediente.
- **Avisos**: con firmas, a cada firmante le llega un aviso a la campana (`kind: 'signature'`, `ref.type: 'certificate'`, `slot: null`). Al cancelarla, el empleado recibe uno `kind: 'result'` "Constancia cancelada".

Estados (`status`) y su badge: `pendingSignatures` "Pendiente de firmas" (amarillo), `completed` "Firmada" si `requireSignatures` o "Registrada" si no (verde), `cancelled` "Cancelada" (gris). Sanción (`sanction.type`): `none` "Sin sanción", `discount` "Descuento", `days` "Suspensión".

## La vista de cada constancia

```ts
type Ref = { id: string; employeeNumber: number; name: string };
type CertificateSlot = {
  id: string;
  role: 'employee' | 'witness' | 'leader' | 'doh';
  label: string;             // "Empleado", "Testigo 1", "Jefe inmediato", "Recursos Humanos"
  assignedTo: Ref | null;    // empleado y testigos
  candidates: Ref[];         // líder y RH: quiénes pueden firmar (solo mientras falta esa firma)
  signedBy: { id: string; employeeNumber: number; name: string; position: string | null } | null;
  signatureUrl: string | null;
  signedAt: string | null;
  refused: boolean;          // solo empleado
  done: boolean;
};
type Certificate = {
  id: string;
  employee: Ref;
  department: { id: string; name: string } | null;
  employeeName: string;
  employeePosition: string | null;
  eventDate: string;         // YYYY-MM-DD
  eventTime: string;         // HH:mm
  place: string;
  facts: string;
  article: string | null;
  involved: Ref[];
  background: { id: string; eventDate: string; article: string | null; status: 'pendingSignatures' | 'completed' | 'cancelled' }[];
  sanction: {
    type: 'none' | 'discount' | 'days';
    amount: number | null;                    // discount
    discountFrom: 'bonus' | 'salary' | null;  // discount
    days: string[];                           // days
    paid: boolean | null;                     // days
  };
  payrollDate: string;       // día que define el periodo de prenómina del descuento (el día en que se creó)
  notes: string | null;
  requireSignatures: boolean;
  signatures: CertificateSlot[];   // vacío si no lleva firmas
  status: 'pendingSignatures' | 'completed' | 'cancelled';
  completedAt: string | null;
  hasDocument: boolean;
  periodClosed: boolean;     // la prenómina de algún día ya se cerró: ya no se cancela
  cancellation: { userId: string | null; name: string; reason: string; at: string } | null;
  history: { userId: string | null; name: string; action: string; detail: string | null; at: string }[];
  createdBy: { userId: string | null; name: string };
  createdAt: string;
  updatedAt: string;
};
```

Historial (`action`): `created` "Constancia creada" (detail = la sanción en texto), `signed` "Firma", `refused` "Se negó a firmar", `refusalUndone` "Negativa quitada", `completed` "Completa" (detail "Ya firmaron todos" o "No lleva firmas"), `cancelled` "Cancelada".

Texto de la sanción para la tabla y el detalle: "Sin sanción", "Descuento de $500.00 del bono" / "del sueldo", "Suspensión sin goce de sueldo: 14/12/2026" / "con goce".

## 1. Configuración → Constancias

Nueva sección en Configuración (campo de permiso `certificates` de `admin-employees-config`), con `PATCH /tenant/admin-employees/settings { certificates }` (la sección completa):

```ts
certificates: { requireSignatures: boolean; witnesses: number; articles: string[] }
```

- **Lleva firmas** (`requireSignatures`, switch; por defecto encendido). Info: "Si está apagado, la constancia queda registrada al crearla y su PDF va directo al expediente, sin firmas".
- **Testigos** (`witnesses`, 0 a 4; por defecto 1). Solo visible con el switch encendido. Info: "Cuántos testigos elige RH en cada constancia".
- **Artículos del reglamento** (`articles`): lista editable (agregar, editar, quitar), hasta 200, sin repetir (400 "Hay artículos repetidos"). Info: "Se eligen al crear la constancia; ej. Artículo 12, fracción III".
- En **Aprobadores**, el tipo **Constancias** ya existe: ahí se configura quién firma como RH y quién autoriza a los líderes (solo se usa con firmas).

En **Configuración → Formatos**, el formato "Constancias" cambió: ahora es disciplinario, con las variables `{fechaHechos}`, `{horaHechos}`, `{lugar}`, `{hechos}`, `{articulo}`, `{sancion}`, `{involucrados}`, `{antecedentes}`, `{testigos}` (y `{motivo}`, que son los hechos). El back ya las regresa en la lista de variables del formato; no hay que cambiar nada si esa pantalla las lee del back.

## 2. Pantalla `/app/admin-employees/certificates`

Sección de permisos `admin-employees-certificates`: `read` (lista, detalle y PDF), `create` (crear), `update` (firmas y negativa), `delete` (cancelar). El admin creará el submenú con href `/app/admin-employees/certificates`.

### Lista

`GET /tenant/admin-employees/certificates?page=&limit=&from=&to=&employeeId=&departmentId=&sanction=&status=` (from y to por **fecha de los hechos**).

Columnas: No., Empleado, Departamento, Fecha de los hechos, Artículo, Sanción (texto), Firmas ("2 de 4", contando `done`; "Sin firmas" si `requireSignatures` es false), Estado (badge) y Creada.

### Modal "Nueva constancia" (con `create`)

- **Empleado** (buscador de empleados activos).
- **Fecha y hora de los hechos** (`eventDate` no futura, `eventTime` HH:mm), **Lugar** (3 a 300) y **Hechos** (textarea, 10 a 3000).
- **Artículo del reglamento**: select con `settings.certificates.articles` (opcional). Si el catálogo está vacío, texto gris "Agrega los artículos en Configuración → Constancias".
- **Involucrados** (opcional): multiselect de empleados, sin el de la constancia.
- **Antecedentes** (opcional): al elegir el empleado, carga `GET /tenant/admin-employees/certificates?employeeId=<id>&limit=100` y muestra checkboxes con las que no estén canceladas ("09/12/2026 — Artículo 12, fracción III — Descuento de $500.00 del bono").
- **Testigos**: solo si `settings.certificates.requireSignatures`; exactamente `settings.certificates.witnesses` empleados activos, distintos y sin el empleado.
- **Sanción** (radio): Sin sanción / Descuento / Días de suspensión.
  - Descuento: **Monto** (número > 0, dos decimales, prefijo $) y **De dónde** (radio Bono / Sueldo).
  - Días de suspensión: **calendario** (1 a 30 días; deshabilita fines de semana o días que no le tocan según su turno si el front ya tiene el turno) y switch **"Con goce de sueldo"** (por defecto apagado = sin goce). El back responde en `sanction.days` con el día que falla, ej. "El 12/12/2026 no le toca trabajar según su turno".
- **Observaciones** (opcional).
- `POST /tenant/admin-employees/certificates { employeeId, eventDate, eventTime, place, facts, article?, involvedIds?, backgroundIds?, witnessIds?, sanction: { type, amount?, discountFrom?, days?, paid? }, notes? }`.
- Respuestas: 400 con `field` (muéstralo en su campo); 400 sin campo si falta configurar líder o RH en Aprobadores → Constancias; 409 si un día de suspensión ya está en otra constancia.
- Al crear: toast "Constancia creada" y abre su detalle.

### Detalle (página o drawer ancho)

1. **Encabezado**: empleado, puesto, departamento, badge y **"Ver PDF"** (`GET /:id/pdf`, `application/pdf`; borrador mientras faltan firmas).
2. **Datos**: fecha y hora, lugar, hechos, artículo, involucrados, antecedentes (con enlace a cada una), sanción y observaciones. Con descuento, nota gris "Se aplica en la prenómina del periodo del <payrollDate>".
3. **Firmas** (solo si `requireSignatures`): igual que en Penalizaciones (tarjetas, "Pendiente: puede firmar desde su portal", botón **"Firmar aquí"** con selector de `candidates`, NIP y canvas si responde 400 en `signature`). `POST /:id/signatures/{slotId}/sign { signerId?, secret, signature? }`. En la casilla del empleado: **"Se negó a firmar"** (`POST /:id/refusal`) y **"Quitar negativa"** (`DELETE /:id/refusal`).
4. **Historial**.
5. **Cancelar** (con `delete`, si no está cancelada y `periodClosed` es false): `DELETE /:id { reason }` con motivo obligatorio. Confirmación: "Los días de suspensión vuelven a ser normales, el descuento ya no aplica y el PDF sale del expediente".

## 3. Portal: firmar mi constancia

Junto a "Por firmar" de permisos, vacaciones, horas extras, actas y penalizaciones:

- `GET /tenant/me/certificates/to-sign`: las que me toca firmar; cada una es `Certificate` más `canSign: { slotId, label } | null`. Texto: "Constancia de <employeeName> — hechos del <eventDate> — <sanción> — firmas como <canSign.label>".
- `GET /tenant/me/certificates/{id}` (404 si no estoy en ella; ahí lleva el aviso de la campana con `ref.type === 'certificate'`) y `GET /tenant/me/certificates/{id}/pdf` (botón "Leer constancia").
- **"Firmar"** (solo con `canSign`): NIP o contraseña → `POST /tenant/me/certificates/{id}/sign { secret }`, con su firma guardada. 409 "Primero guarda tu firma en tu perfil" lleva al canvas de su perfil; 400 en `secret` = NIP incorrecto; 429 = bloqueado 15 min; los demás 409 ("Ya firmaste esta constancia", "No te toca firmar esta constancia", "Se asentó que te negaste a firmar: pide a RH que quite la negativa", "La constancia ya tiene todas sus firmas") con su `message`.

## 4. Faltas

En el resumen del proceso del día, `summary.skipped.certificate` = empleados con día de suspensión de una constancia: etiqueta "Día de suspensión".

## 5. Expediente

En "Documentos generados" (`dataExtra.generated`) ahora también llegan las constancias completas: `source.type === 'certificate'`, título como "Constancia - hechos del 09/12/2026 (Suspensión sin goce de sueldo: 14/12/2026)" y fecha del día en que quedó completa. El enlace "Ver constancia" lleva a `/app/admin-employees/certificates/{source.id}` (solo con permiso `read` de constancias).

## Pruebas manuales

1. Configuración → Constancias: "Lleva firmas" encendido, 1 testigo y dos artículos. En Aprobadores → Constancias, quien firma por RH.
2. Crea una constancia con un artículo, un testigo y suspensión sin goce un sábado: error en el calendario. Con un día hábil: se crea "Pendiente de firmas" con 4 casillas.
3. Intenta otra constancia con el mismo día de suspensión: 409.
4. El testigo y RH firman desde su portal (la campana les avisa), el líder con "Firmar aquí" y asienta la negativa del empleado: pasa a "Firmada" y el PDF aparece en su expediente.
5. Procesa en Faltas el día de suspensión: el empleado no lleva falta y el resumen dice "Día de suspensión".
6. Crea otra constancia al mismo empleado con descuento de $500 del bono y la anterior como antecedente: el detalle muestra el antecedente.
7. Cancela la primera: su PDF sale del expediente y ya no aparece como antecedente elegible.
8. Apaga "Lleva firmas" y crea una constancia sin sanción: nace "Registrada", sin casillas, y su PDF ya está en el expediente.
