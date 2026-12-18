# Prompt para el front: Actas de inasistencia (vista de RH, portal y expediente)

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Son tres partes:
1. **Pantalla de RH** (`/app/admin-employees/absence-acts`): levanta, recaba firmas, recibe el comprobante y determina.
2. **Portal del firmante**: cada firmante (trabajador, testigos, líder y RH) firma **desde su propia sesión o su portal**, con su firma guardada y su NIP o contraseña. RH también puede recabar una firma en su sesión (por ejemplo, si la persona no tiene acceso al portal).
3. **Expediente del empleado**: al concluir, el PDF final aparece en su expediente con título y fecha.

Reutiliza lo que ya existe:
- la lista y los filtros de Incapacidades y Horas extras (`front-incapacidades.md`, `front-horas-extras.md`);
- el canvas de firma del portal (`front-portal-permisos.md`): el mismo componente para dibujar la firma;
- la subida de archivos del Expediente (`front-expediente.md`): mismo componente, mismos tipos y mismo tope de 10 MB;
- el visor de PDF de la vista previa de Formatos (`front-formatos.md`).

Usa:
- server actions con `runAction` y `apiRequest`;
- `Field*` con `info` (tooltip del label), modales, drawers, toasts y tablas;
- permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`.
- Los listados paginados traen `total`, `page` y `limit` en la raíz.
- Los errores de validación traen `error: [{ field, message }]`: muéstralos en su campo (`witnessIds`, `secret`, `signerId`, `signature`, `proof`, `result`).
- **Importante:** un NIP o contraseña equivocados al firmar responden **400 con error en `secret`**, no 401. No cierres la sesión de RH.
- Los demás errores (403, 404, 409, 413, 415, 429) se muestran con su `message` tal cual.

## Qué es

- **Solo RH la levanta**, sobre una **falta activa e injustificada**. Una sola acta por falta.
- **Firman:** el trabajador (o RH asienta que **se negó a firmar**), su líder directo, Recursos Humanos y los **testigos** que pide Configuración → Actas (4 por defecto). Los testigos firman siempre.
- **Plazo de audiencia:** empieza con la última firma y dura lo que diga Configuración → Actas (24 h por defecto).
- **Determinación de RH:**
  - **Justificada:** pide el comprobante (texto) y su archivo. Se puede en cuanto lo presenta, aunque no haya vencido el plazo. La falta pasa a justificada: **sigue siendo falta** en prenómina, solo cambia su clave.
  - **Injustificada:** solo al vencer el plazo. La falta se queda igual.
- El **PDF** usa los textos y logos de Configuración → Formatos → "Actas de inasistencia". Al concluir se guarda el PDF final (en el acta y en el **expediente** del trabajador); antes sale con marca de agua BORRADOR.
- **Avisos:** al levantar el acta, a cada firmante le llega un aviso a su campana (`kind: 'signature'`, `ref.type: 'absenceAct'`, `slot: null`). Se completa solo cuando firma (o ya no le toca). Al determinar, el trabajador recibe un aviso `kind: 'result'`.
- Si la falta deja de estar activa (una checada, un permiso, una incapacidad o RH la cancela), el acta abierta **se cancela sola**.

Estados (`status`) y su badge:

| status | Texto | Color |
|---|---|---|
| `pendingSignatures` | Pendiente de firmas | amarillo |
| `hearing` | En audiencia | azul |
| `concluded` | Concluida | verde |
| `cancelled` | Cancelada | gris |

Resultado (`determination.result`): `justified` "Justificada", `unjustified` "Injustificada".

## La vista de cada acta

```ts
type Ref = { id: string; employeeNumber: number; name: string };
type Slot = {
  id: string;
  role: 'employee' | 'leader' | 'doh' | 'witness';
  number: number;            // testigo 1, 2...
  label: string;             // "Trabajador", "Líder directo", "Recursos Humanos", "Testigo 2"
  assignedTo: Ref | null;    // trabajador y testigos
  candidates: Ref[];         // líder y RH: quiénes pueden firmar (solo mientras falta esa firma)
  signedBy: { id: string; employeeNumber: number; name: string; position: string | null } | null;
  signatureUrl: string | null;
  signedAt: string | null;
  refused: boolean;          // solo trabajador
  done: boolean;
};
type AbsenceAct = {
  id: string;
  absence: { id: string; date: string; status: string; justified: boolean } | null;
  employee: Ref;
  department: { id: string; name: string } | null;
  absenceDate: string;
  employeeName: string;
  employeePosition: string | null;
  fields: { workplace: string; schedule: string; noticeText: string; workerStatement: string; workerDeclinedStatement: boolean };
  signatures: Slot[];
  status: 'pendingSignatures' | 'hearing' | 'concluded' | 'cancelled';
  hearingHours: number;
  hearingStartedAt: string | null;
  hearingEndsAt: string | null;
  hearingEnded: boolean;
  editable: boolean;         // nadie ha firmado: datos y testigos se pueden cambiar
  proofFile: { url: string; contentType: string; size: number; originalName: string | null; uploadedAt: string } | null;
  determination: { userId: string | null; name: string; result: 'justified' | 'unjustified'; proof: string | null; notes: string | null; at: string } | null;
  hasDocument: boolean;
  cancellation: { userId: string | null; name: string; reason: string; at: string } | null;
  history: { userId: string | null; name: string; action: string; detail: string | null; at: string }[];
  createdBy: { userId: string | null; name: string };
  createdAt: string;
  updatedAt: string;
};
```

Etiquetas del historial (`action`): `created` "Acta levantada", `updated` "Acta editada", `signed` "Firma", `refused` "Se negó a firmar", `refusalUndone` "Negativa quitada", `hearingStarted` "Inicia la audiencia", `proofUploaded` "Comprobante subido", `proofRemoved` "Comprobante quitado", `determined` "Determinación", `cancelled` "Cancelada". Muestra también `detail` y `name`.

## Pantalla `/app/admin-employees/absence-acts`

Sección de permisos `admin-employees-absence-acts`:
- `read`: lista, detalle y PDF;
- `create`: levantar;
- `update`: editar, firmas, negativa, comprobante y determinación;
- `delete`: cancelar.

El admin creará el submenú con href `/app/admin-employees/absence-acts`.

### Lista

`GET /tenant/admin-employees/absence-acts?page=&limit=&from=&to=&employeeId=&departmentId=&status=&result=`

- `from` y `to` filtran por el día de la falta.
- Columnas: No., Empleado, Departamento, Día de la falta, Firmas (ej. "5 de 7", contando `done`), Estado (badge), Resultado y "Vence la audiencia" (`hearingEndsAt`, solo en audiencia).

### Levantar (modal, con `create`)

Se abre desde dos lugares:
- el botón "Levantar acta" de la lista, donde se elige la falta: activas e injustificadas, del selector de faltas de `front-faltas.md`;
- la pantalla de **Faltas**: botón "Levantar acta" en cada falta con `status === 'active'`, `justified === false`, `act === null` y `periodClosed === false`.

Campos:
- **Testigos:** selector múltiple de empleados activos. Exactamente `settings.acts.witnesses` (léelo de `GET /tenant/admin-employees/settings`). Sin el trabajador. El back también rechaza al líder o a RH cuando son los únicos que pueden firmar esa casilla.
- **Centro de trabajo y domicilio**, **Horario**: los precarga el back. Déjalos vacíos al crear; después se editan en el detalle.
- **Aviso del trabajador:** si dio aviso, a quién, por qué medio y qué manifestó.
- **Manifestación del trabajador** y el switch **"Se negó a declarar"** (si está activo, deshabilita la manifestación).

`POST /tenant/admin-employees/absence-acts { absenceId, witnessIds, fields: { noticeText, workerStatement, workerDeclinedStatement } }`.

Respuestas:
- 409 si la falta está cancelada, justificada, en una prenómina cerrada o ya tiene acta;
- 400 sin mensaje de campo si falta configurar el líder o RH en Configuración → Aprobadores → Faltas.

### Detalle (página o drawer ancho)

1. **Encabezado:** trabajador, puesto, departamento, día de la falta, badge de estado y botón **"Ver PDF"** (`GET /:id/pdf`; responde `application/pdf`, ábrelo en el visor o en otra pestaña).
2. **Datos del acta:** los 5 `fields`.
   - Editables solo si `editable`, con `PATCH /:id { fields }`.
   - Los testigos también se cambian solo si `editable`, con `PATCH /:id { witnessIds }`.
   - Si no es editable, muestra los datos de solo lectura y la nota: "Ya firmó alguien: el acta ya no se puede cambiar. Si hay un error, cancélala y levanta otra".
3. **Firmas:** una tarjeta por casilla con `label`, quién firma, la imagen de la firma (`signatureUrl`) y la hora. En la del trabajador con `refused`, muestra "Se negó a firmar". Las casillas sin firmar muestran "Pendiente: puede firmar desde su portal" (la lista se actualiza sola al recargar el detalle).
   - Si `status === 'pendingSignatures'` y la casilla no está `done`, botón **"Firmar aquí"** (para recabar la firma en la sesión de RH). Abre un modal:
     - En líder o RH con más de un candidato: selector "¿Quién firma?" con `candidates`. Si hay uno, muéstralo fijo. En trabajador y testigos, la persona es `assignedTo`.
     - Campo **NIP o contraseña** de quien firma (tipo password).
     - Si el back responde 400 en `signature` ("no tiene firma guardada: que la dibuje"), muestra el **canvas de firma** en el mismo modal y reenvía con `signature` = PNG en base64 **sin** el prefijo `data:image/png;base64,`. Esa firma se guarda como la de la persona.
     - `POST /:id/signatures/{slotId}/sign { signerId?, secret, signature? }`.
     - 429: demasiados intentos fallidos de esa persona (15 minutos).
   - En la casilla del trabajador, mientras falten firmas: botón **"Se negó a firmar"** (`POST /:id/refusal`, con confirmación). Con la negativa puesta: **"Quitar negativa"** (`DELETE /:id/refusal`).
4. **Audiencia** (si `status === 'hearing'`): cuenta regresiva hasta `hearingEndsAt`.
   - **Comprobante:** subir o reemplazar (`PUT /:id/proof-file`, bytes en el body, `Content-Type` y `X-File-Name` con `encodeURIComponent`; PDF, JPG, PNG o WebP hasta 10 MB) y quitar (`DELETE /:id/proof-file`).
   - **Determinar** (modal), `POST /:id/determination { result, proof?, notes? }`:
     - **Justificada:** "Comprobante presentado" es un combobox con texto libre. Las sugerencias salen de `GET /tenant/admin-employees/absence-acts/proofs` (`[{ name, uses }]`, el más usado primero): es el catálogo que se va formando con lo que se captura. Deshabilitada si no hay `proofFile` (tooltip: "Sube primero el archivo del comprobante").
     - **Injustificada:** deshabilitada mientras `hearingEnded` sea false (tooltip: "El plazo de audiencia no ha vencido").
     - Notas opcionales.
5. **Determinación** (si concluida): resultado, comprobante, notas, quién y cuándo, y "Ver PDF".
6. **Historial** con las etiquetas de arriba.
7. **Cancelar** (con `delete`, solo pendiente o en audiencia): `DELETE /:id { reason }` con motivo obligatorio. La falta no cambia.

## Portal: firmar mi acta

Va en el portal de la persona (empleado con NIP o usuario del ERP ligado a un empleado), junto a "Por firmar" de permisos, vacaciones y horas extras. Usa los endpoints `/tenant/me/...` igual que esos.

- `GET /tenant/me/absence-acts/to-sign`: actas que me toca firmar ahora. Cada una es la misma vista `AbsenceAct` de arriba más `canSign: { slotId, label } | null` (ej. `label: "Testigo 2"`). Muéstralas en la bandeja "Por firmar" con el texto "Acta de inasistencia de <employeeName> — falta del <absenceDate> — firmas como <canSign.label>".
- `GET /tenant/me/absence-acts/{id}`: el detalle (404 si no estoy en esa acta). Al abrir el aviso de la campana con `ref.type === 'absenceAct'`, lleva aquí.
- `GET /tenant/me/absence-acts/{id}/pdf`: el PDF (BORRADOR) para **leerla antes de firmar**. Pon el botón "Leer acta" bien visible.
- Detalle de solo lectura: datos del acta (`fields`), día de la falta y tarjetas de firmas con su estado. Nada se edita desde el portal.
- Botón **"Firmar"** (solo si `canSign`): modal con NIP o contraseña → `POST /tenant/me/absence-acts/{id}/sign { secret }`. Firma con **su firma guardada**.
  - 409 "Primero guarda tu firma en tu perfil": lleva a su perfil (canvas de firma del portal, ya existe) y regresa.
  - 400 en `secret`: NIP incorrecto (no cierres la sesión). 429: bloqueado 15 minutos.
  - 409 "Ya firmaste esta acta", "No te toca firmar esta acta", "Se asentó que te negaste a firmar: pide a RH que quite la negativa": muestra el `message`.
  - Al firmar, toast con el `message` (si fue la última firma dice que empezó el plazo de audiencia) y saca el acta de "Por firmar".

## Expediente del empleado

`GET /tenant/admin-employees/employees/{id}/documents` ahora trae, además de lo de siempre, `dataExtra.generated`:

```ts
type GeneratedDoc = {
  id: string;
  title: string;            // "Acta de inasistencia - falta del 07/12/2026 (injustificada)"
  date: string;             // YYYY-MM-DD: día de la determinación
  source: { type: 'absenceAct'; id: string };
  file: { url: string; contentType: string; size: number; originalName: string | null; uploadedAt: string };
  createdBy: { userId: string | null; name: string };
  createdAt: string;
};
```

- En la pestaña Documentos, agrega una sección **"Documentos generados"** debajo de los documentos del catálogo: tabla con Fecha (DD/MM/AAAA), Título, Generó (`createdBy.name`) y botón "Ver" (abre `file.url`, URL firmada de 1 hora: si caduca, recarga la lista).
- Son de **solo lectura**: sin editar, reemplazar ni eliminar. No cuentan en el resumen (`summary`).
- Si `source.type === 'absenceAct'`, agrega un enlace "Ver acta" a `/app/admin-employees/absence-acts/{source.id}` (solo con permiso `read` de actas).
- Vacía: "Aquí aparecerán las actas y otros documentos que genere el sistema".

## Faltas

- `GET /tenant/admin-employees/absences` trae en cada falta `act: { id, status } | null` (el acta viva).
- Muestra un chip "Acta: <estado>" que lleva al detalle del acta.
- Si el acta está abierta (`pendingSignatures` o `hearing`), deshabilita "Justificar" con el tooltip "Se justifica con la determinación del acta". El back responde 409 si se intenta.

## Pruebas manuales

1. En Configuración: Aprobadores → Faltas con quien firma por RH, y el departamento del trabajador con líder. Actas con 4 testigos y 24 h.
2. Procesa un día en Faltas para que un empleado tenga una falta injustificada.
3. Levanta el acta desde Faltas. Elegir 3 testigos debe marcar el error en el selector.
4. Entra al portal como un testigo: le llegó el aviso a la campana y el acta está en "Por firmar". Lee el PDF y firma desde ahí con un NIP equivocado (error en el campo) y luego con el correcto. En la pantalla de RH su casilla ya aparece firmada.
5. Firma el líder en la sesión de RH ("Firmar aquí") con su NIP: en su portal el aviso queda completo y el acta ya no está en "Por firmar".
6. Con un testigo que no tiene firma: en el portal le pide guardarla en su perfil; en la sesión de RH el modal pide dibujarla. Después de firmar, en su portal ya aparece su firma guardada.
7. Intenta editar los datos: ya no se puede.
8. Firman los demás y RH marca "Se negó a firmar": pasa a "En audiencia" con su cuenta regresiva.
9. Injustificada sigue deshabilitada. Sube un comprobante, determina "Justificada" con "Receta del IMSS": la falta queda justificada, el chip de Faltas dice "Concluida" y al trabajador le llega el aviso del resultado.
10. En el expediente del trabajador, "Documentos generados" muestra el acta con su fecha y título, y abre el PDF final.
11. En otra acta, el comprobante sugiere "Receta del IMSS".
12. Levanta otra acta y cancela la falta desde Faltas: el acta aparece como cancelada sola y los avisos de firma ya no están pendientes. Restaura la falta: se puede levantar otra.
13. Abre el PDF en borrador y el final: lleva los textos de Configuración → Formatos, las firmas y, si hay comprobante, el anexo al final.
