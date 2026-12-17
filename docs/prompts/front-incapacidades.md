# Prompt para el front: Incapacidades (vista de RH)

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos. Esta pantalla es **solo del ERP (RH)**: no va en el portal del empleado y no lleva firmas.

Reutiliza lo que ya existe:
- la lista y los filtros de Horas extras y Vacaciones (`front-horas-extras.md`, `front-vacaciones.md`);
- la subida de archivos del Expediente (`front-expediente.md`): mismo componente, mismos tipos y mismo tope de 10 MB.

Usa:
- server actions con `runAction` y `apiRequest`;
- `Field*` con `info` (tooltip del label), modales, drawers, toasts y tablas;
- permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`.
- Los listados paginados traen `total`, `page` y `limit` en la raíz.
- Los errores de validación traen `error: [{ field, message }]`: muéstralos en su campo. Los de la hoja pueden llegar como `sheet.folio`, `sheet.from`, `sheet.to` o como `folio`, `from`, `to`: en el modal de registrar, pon los dos en los campos de la hoja.
- Los demás errores (403, 404, 409, 413, 415) se muestran con su `message` tal cual.

## Qué es

- **Solo RH las registra.** Un registro por **padecimiento** (ej. "brazo quebrado").
- Cada registro tiene **hojas del IMSS** (CITT). Cada hoja tiene folio, tipo (inicial, subsecuente o recaída), rango de días y su archivo.
- Si el IMSS da más días por el **mismo** padecimiento, se **agrega otra hoja al mismo registro**. Así queda la cronología. Si es **otro** padecimiento, es otro registro.
- **Ramo:** enfermedad general, riesgo de trabajo o maternidad.
- **Documentos del riesgo de trabajo**, uno por registro: ST-7 que llena la empresa, ST-7 sellado por el IMSS y ST-2 de alta.
- **Faltas:** los días de las hojas no llevan falta. Al registrar o agregar una hoja se cancelan las faltas que ya había en esos días. Al quitar la hoja o eliminar el registro, vuelven.
- **Prenómina cerrada:** no se puede registrar, mover, quitar ni eliminar nada que toque días de una prenómina cerrada (409). El folio y el tipo sí se pueden corregir.
- **Estado** (lo calcula el back, no se escoge):

| `status` | Etiqueta | Cuándo |
|---|---|---|
| `notice` | Aviso de incapacidad | Falta el archivo de alguna hoja |
| `sheet` | Posesión de hoja | Todas las hojas tienen archivo |
| `accounting` | Entregada a contabilidad | Todas las hojas se entregaron |
| `discharged` | Alta | RH dio el alta |

Agregar una hoja nueva regresa el registro a "Aviso" hasta que se suba y se entregue.

## La vista de cada registro

```ts
interface IStoredFileView { url: string | null; contentType: string; size: number; originalName: string | null; uploadedAt: string }

interface IDisability {
  id: string;
  employee: { id: string; employeeNumber: number; name: string };
  department: { id: string; name: string } | null;
  category: 'general' | 'workRisk' | 'maternity';
  status: 'notice' | 'sheet' | 'accounting' | 'discharged';
  notes: string | null;
  from: string;   // primer día de todas las hojas
  to: string;     // último día
  days: number;   // días naturales de todas las hojas
  sheets: {
    id: string;
    folio: string;
    type: 'initial' | 'subsequent' | 'relapse';
    from: string;
    to: string;
    days: number;
    file: IStoredFileView | null;
    deliveredAt: string | null;
    deliveredBy: { userId: string | null; name: string } | null;
    locked: boolean;   // algún día ya está en una prenómina cerrada: no se pueden cambiar sus fechas ni quitarla
    createdAt: string;
  }[];                 // en orden de fecha
  documents: { st7Company: IStoredFileView | null; st7Imss: IStoredFileView | null; st2: IStoredFileView | null };
  discharge: { userId: string | null; name: string; date: string; notes: string | null; at: string } | null;
  history: { userId: string | null; name: string; action: string; detail: string | null; at: string }[];
  createdBy: { userId: string | null; name: string };
  createdAt: string;
  updatedAt: string;
}
```

Etiquetas:
- `category`: general → "Enfermedad general", workRisk → "Riesgo de trabajo", maternity → "Maternidad".
- `type`: initial → "Inicial", subsequent → "Subsecuente", relapse → "Recaída".
- `history.action`:
  - created → "Registró"; updated → "Editó"
  - sheetAdded → "Agregó hoja"; sheetUpdated → "Corrigió hoja"; sheetRemoved → "Quitó hoja"
  - fileUploaded → "Subió archivo"; fileRemoved → "Quitó archivo"
  - delivered → "Entregó a contabilidad"
  - discharged → "Dio de alta"; dischargeUndone → "Quitó el alta"
  - deleted → "Eliminó"

  Muestra `detail` abajo de la acción, en gris.

## Pantalla `/app/admin-employees/disabilities`

Sección de permisos **`admin-employees-disabilities`**:

| Acción | Qué permite |
|---|---|
| `read` | Ver |
| `create` | Registrar y agregar hojas |
| `update` | Editar, subir archivos, entregar a contabilidad, dar y quitar el alta |
| `delete` | Eliminar el registro, quitar hojas y quitar archivos |

Sin `read`, no muestres la pantalla. Agrégala al submenú de Administración de empleados con el `href` de la sección.

### Lista

`GET /tenant/admin-employees/disabilities?page=&limit=&from=&to=&employeeId=&departmentId=&status=&category=&folio=`
- `from` y `to` traen las que tienen **algún día** en el rango.
- Filtros: rango de fechas, empleado, departamento, estado, ramo y búsqueda por folio.
- Columnas: No., Empleado, Departamento, Ramo, Del, Al, Días, Hojas (cantidad), Estado (badge de color) y Alta (fecha o "—").

### Registrar (modal, con `create`)

1. Campos:
   - **Empleado:** select con búsqueda.
   - **Ramo** (`info`: "Enfermedad general, riesgo de trabajo o maternidad, como viene en la hoja del IMSS").
   - **Notas** (opcional; `info`: "Ej. el padecimiento: fractura de brazo derecho").
2. Bloque **"Primera hoja"**:
   - **Folio** (`info`: "Folio CITT de la hoja del IMSS"; se guarda en mayúsculas);
   - **Tipo** (por defecto Inicial);
   - **Del** y **Al**. Muestra los días en vivo: "{n} días".
3. Envía `POST /tenant/admin-employees/disabilities` con `{ employeeId, category, notes, sheet: { folio, type, from, to } }`.
   - 201: toast "Incapacidad registrada" y abre el detalle para subir el archivo.
   - 409 (fechas encimadas con otra hoja, folio repetido o prenómina cerrada): muestra el `message`.

### Detalle (drawer o página)

`GET /tenant/admin-employees/disabilities/:id`.

**Encabezado:**
- empleado, departamento, ramo, estado (badge), del–al, días totales y notas;
- con `update`, "Editar" (ramo y notas) → `PATCH /:id` `{ category?, notes? }`.

**Línea de tiempo de hojas**, en orden. Cada hoja muestra:
- folio, tipo, del–al y días;
- el archivo (ver / reemplazar / quitar);
- "Entregada a contabilidad el {fecha} por {nombre}", o "Sin entregar".

Acciones de cada hoja:
- **Subir archivo** (con `update`): `PUT /:id/sheets/:sheetId/file`. Mismo componente del Expediente:
  - el body son los bytes, con su `Content-Type`;
  - el nombre va en `X-File-Name` con `encodeURIComponent`;
  - el back acepta PDF, JPG, PNG o WebP, hasta 10 MB (413 y 415 con su `message`).
- **Quitar archivo** (con `delete`): `DELETE /:id/sheets/:sheetId/file`. Confirma antes con: "Si ya estaba entregada a contabilidad, se quita la entrega".
- **Corregir** (con `update`): `PATCH /:id/sheets/:sheetId` `{ folio?, type?, from?, to? }`. Si `locked`, deshabilita las fechas y muestra el `info` "Ya está en una prenómina cerrada".
- **Quitar hoja** (con `delete`, solo si hay más de una y no está `locked`): `DELETE /:id/sheets/:sheetId`. Confirma con: "Sus días ya pasados vuelven a llevar falta".

Botones debajo de las hojas:
- **"Agregar hoja"** (con `create`, oculto si tiene alta). Abre un modal con folio, tipo (por defecto **Subsecuente**), del y al. Sugiere "Del" = el día siguiente al último `to`.
  - Envía `POST /:id/sheets`.
  - Los 409 se muestran con su `message`.
- **"Entregar a contabilidad"** (con `update`). Habilitado si alguna hoja tiene archivo y no se ha entregado.
  - Envía `POST /:id/deliver`.
  - Toast "Entregada a contabilidad".

**Documentos del riesgo de trabajo.** Muéstralos siempre, pero resáltalos si `category === 'workRisk'`. Son tres renglones:
- ST-7 de la empresa;
- ST-7 sellado por el IMSS;
- ST-2 de alta.

Cada uno se sube con `PUT /:id/documents/{st7Company|st7Imss|st2}/file` y se quita con `DELETE` en la misma ruta. Es el mismo componente de archivo.

**Alta:**
- Sin alta, con `update`: botón **"Dar de alta"**. Abre un modal con **"Regresa a trabajar el"** (fecha; sugiere el día siguiente al último `to`) y notas.
  - Envía `POST /:id/discharge` `{ date, notes? }`.
  - El error de la fecha llega en `date`.
- Con alta: muestra "Alta el {date} por {name}" y sus notas.
  - Con `update`: "Quitar alta" → `DELETE /:id/discharge`.

**Historial** al final.

**Eliminar** (con `delete`):
- pide el motivo, que es obligatorio;
- envía `DELETE /:id` `{ reason }`;
- antes, confirma con: "Sus días ya pasados vuelven a llevar falta y se borran sus archivos";
- un 409 (prenómina cerrada) se muestra con su `message`.

## Faltas

En la lista de Faltas, las canceladas por una incapacidad llegan con `cancellation.cause: 'incidence'` y el motivo "Una incapacidad cubre ese día". No hay que cambiar nada.

En la bitácora de corridas, `summary.skipped` trae una llave nueva: **`disability`**. Muéstrala como "Incapacidad" junto a "Permiso" y "Vacaciones".

## Pruebas manuales

1. Registra una incapacidad de 3 días ya pasados para alguien con falta en esos días. Las faltas quedan canceladas con el motivo "Una incapacidad cubre ese día".
2. Agrega una segunda hoja (subsecuente) al mismo registro. La línea de tiempo muestra las dos, en orden, y el estado regresa a "Aviso".
3. Intenta agregar una hoja que se encima con otra, o con un folio que ya existe: sale el 409 con su mensaje.
4. Sube el archivo de las dos hojas: el estado pasa a "Posesión de hoja". Entrega a contabilidad: pasa a "Entregada a contabilidad".
5. Da de alta: el botón "Agregar hoja" desaparece. Quita el alta: vuelve.
6. Elimina el registro con motivo: las faltas de esos días vuelven.
7. Con un usuario sin la sección `admin-employees-disabilities`, la pantalla no aparece.
