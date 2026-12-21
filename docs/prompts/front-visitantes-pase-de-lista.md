# Prompt para el front: visitantes y pase de lista de emergencia

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos.

El back ya tiene dos pantallas nuevas en Administración de empleados:

1. **Visitantes:** recepción registra la entrada de cada visita con la **firma del visitante dibujada en pantalla**, y la salida con otra firma. Si captura a quién visita, a ese empleado le llega "Tienes una visita" a su campana.
2. **Pase de lista de emergencia**, para simulacros o siniestros. Al iniciarlo, el back toma la foto de **quién está dentro en ese momento**:
   - los empleados que checaron entrada y aún no checan su salida, agrupados por departamento;
   - los visitantes que no han salido.

   El encargado palomea a cada persona cuando la nombran, agrega a quien falte y lo cierra. Se imprime en blanco, para palomear en papel, o ya palomeado. Queda en un historial.

Reutiliza lo que ya existe:

- tablas con filtros y paginación, modales, `Field*` con `info`, toasts y confirmaciones;
- el selector de empleados de `GET /tenant/admin-employees/employees/options?search` (ya acepta los permisos nuevos);
- la vista de PDF de las actas y constancias;
- server actions con `runAction` y `apiRequest`, y los permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`; los demás (404, 409) se muestran con su `message`.

## 1. Visitantes

- Ruta: `/app/admin-employees/visitors`.
- Permiso: `admin-employees-visitors`. `read` = ver, `create` = registrar entrada, `update` = registrar salida.
- Agrégala al menú de Administración de empleados con un ícono de persona con gafete.

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/tenant/admin-employees/visitors?page&limit&status&from&to&search` | lista; `dataExtra.inside` = cuántos siguen dentro |
| GET | `/tenant/admin-employees/visitors/suggestions?field=name\|company&search&limit` | autocompletar |
| GET | `/tenant/admin-employees/visitors/:id` | detalle con las firmas |
| POST | `/tenant/admin-employees/visitors` | entrada |
| POST | `/tenant/admin-employees/visitors/:id/exit` | salida |

```ts
type Visitor = {
  id: string;
  name: string;
  company: string;
  reason: string;
  host: { id: string; employeeNumber: number; name: string } | null;
  status: 'inside' | 'left';
  entryAt: string;
  exitAt: string | null;
  entrySignature: { url: string | null; signedAt: string; by: { id: string | null; name: string } };
  exitSignature: { url: string | null; signedAt: string; by: { id: string | null; name: string } } | null;
  createdAt: string;
  updatedAt: string;
};
// Sugerencias: { name: string | null; company: string; lastVisitAt: string }[]
```

Diseño:

- Arriba, un indicador **"Dentro ahora: N"** (de `dataExtra.inside`) y el botón **"Registrar entrada"**.
- Pestañas **Dentro** (`status=inside`), **Salieron** (`left`) y **Todas**. Filtros: rango de fechas de entrada (`from`/`to`, por defecto hoy) y buscar por nombre o empresa (el back ignora acentos).
- Columnas: Nombre, Empresa, Motivo, Visita a, Entrada (hora, o fecha y hora si no es de hoy), Salida (o el chip verde "Dentro") y la acción **"Registrar salida"** si sigue dentro.
- Al hacer clic en el renglón: el detalle con las dos firmas (imágenes) y quién las registró.
- **Modal "Registrar entrada"**:
  - **Nombre**: autocompletar con `suggestions?field=name`. Al elegir una sugerencia, llena también **Empresa** si está vacía.
  - **Empresa**: autocompletar con `suggestions?field=company`.
  - **Motivo** (textarea, 300 caracteres).
  - **A quién visita** (opcional): selector de empleados. `info`: "Le llega un aviso a su campana".
  - **Firma del visitante**: un canvas para firmar con el dedo o el mouse, con botón "Borrar".
    - Es obligatoria: no dejes guardar con el canvas vacío.
    - Se manda como `signature: canvas.toDataURL('image/png')`. Recorta los bordes vacíos y escala a 600 px de ancho como máximo, para que pese poco (el back acepta hasta 300 KB).
- **Modal "Registrar salida"**: muestra nombre, empresa y hora de entrada, más el canvas de firma. Manda `POST .../:id/exit { signature }`. Un 409 significa que ya salió: refresca la lista.
- Errores en el campo: `name`, `company`, `reason`, `hostEmployeeId` ("El empleado no existe o no está activo") y `signature`.
- **Campana:** hay un `kind` nuevo, `'visitor'`, con `ref.type: 'visitor'`. Ícono de persona. Al hacer clic solo se marca como leído: es informativo y el empleado no tiene que abrir nada. `status: 'complete'` = la visita ya se fue; muéstralo atenuado con la etiqueta "Ya salió". Aplica tanto a la campana del ERP como a la del portal.

## 2. Pase de lista de emergencia

- Ruta: `/app/admin-employees/roll-calls`.
- Permiso: `admin-employees-roll-calls`. `read` = ver historial e imprimir, `create` = iniciar, `update` = palomear, agregar y cerrar.
- Agrégala al menú con un ícono de alerta o de punto de reunión.

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/tenant/admin-employees/roll-calls?page&limit&status&type` | historial (sin personas, con `summary`); `dataExtra.openId` = el abierto |
| POST | `/tenant/admin-employees/roll-calls` | iniciar `{ type: 'drill' \| 'emergency', notes? }` → 201 con las personas; 409 si ya hay uno abierto |
| GET | `/tenant/admin-employees/roll-calls/:id` | detalle con personas |
| PATCH | `/tenant/admin-employees/roll-calls/:id` | `{ type?, notes? }` (solo abierto) |
| PATCH | `/tenant/admin-employees/roll-calls/:id/marks` | `{ marks: [{ personId, checked }] }` (solo abierto) |
| POST | `/tenant/admin-employees/roll-calls/:id/people` | `{ employeeId }` o `{ name, note? }`, más `checked?` (solo abierto) |
| POST | `/tenant/admin-employees/roll-calls/:id/close` | `{ notes? }` → cerrado |
| GET | `/tenant/admin-employees/roll-calls/:id/pdf?blank=true\|false` | PDF |

```ts
type RollCall = {
  id: string;
  type: 'drill' | 'emergency';   // Simulacro | Emergencia real
  status: 'open' | 'closed';
  notes: string;
  startedAt: string;
  startedBy: { id: string | null; name: string };
  closedAt: string | null;
  closedBy: { id: string | null; name: string } | null;
  summary: { total: number; checked: number; missing: number; employees: number; visitors: number; others: number };
  people: RollCallPerson[];       // vacío en la lista del historial
  updatedAt: string;
};
type RollCallPerson = {
  id: string;                      // personId para marcar
  kind: 'employee' | 'visitor' | 'other';
  refId: string | null;
  employeeNumber: number | null;
  name: string;
  department: { id: string; name: string } | null;
  position: string | null;
  branch: string | null;
  company: string | null;          // visitante: su empresa; other: la nota
  host: string | null;             // visitante: a quién visita
  since: string | null;            // dentro desde (última checada o entrada del visitante)
  addedLater: boolean;
  checked: boolean;
  checkedAt: string | null;
  checkedBy: string | null;
};
```

Diseño:

- **Pantalla principal:**
  - Si hay uno abierto (`dataExtra.openId`), un banner rojo "Pase de lista en curso" con el botón "Continuar".
  - Si no, un botón grande **"Iniciar pase de lista"** que abre un modal: tipo (Simulacro / Emergencia real) y notas. Confirma con "Se tomará la lista de quién está dentro en este momento".
  - Debajo, el **historial**: fecha y hora, tipo, quién lo inició, presentes "40 de 42" (con "2 sin localizar" en rojo si hay), estado y los botones de PDF.
- **Pantalla del pase de lista** (`/app/admin-employees/roll-calls/:id`). Pensada para usarse en un **celular o tablet en el punto de reunión**: renglones grandes, casillas grandes y fáciles de tocar.
  - Arriba, fija: tipo, hora de inicio y un contador grande **"Presentes 12 / 30"** con barra de progreso. Al lado, "Sin localizar: 18" en rojo.
  - Buscador para encontrar a alguien rápido (nombre o número).
  - **Grupos plegables por departamento** (orden alfabético, "Sin departamento" al final), luego **Visitantes** y **Otros**. Cada grupo muestra "5 / 8". Empleados por número.
  - Cada renglón: casilla grande, número, nombre, puesto y "dentro desde 08:55". Los visitantes muestran empresa y a quién visitan.
  - Tocar la casilla marca o desmarca **al instante**:
    - actualiza la pantalla de inmediato;
    - manda `PATCH .../marks` en lote cada 1 s con los cambios pendientes;
    - si falla, revierte y muestra un toast;
    - si la conexión es mala, conserva la cola y reintenta.
  - Filtro rápido "Solo sin localizar".
  - Botón **"Agregar persona"**: elige un empleado (selector) o escribe un nombre con una nota (ej. contratista), con la opción "Ya está presente". Los agregados llevan la etiqueta "Agregado".
  - Botones **"Imprimir en blanco"** (`pdf?blank=true`) e **"Imprimir"** (`pdf`, con las marcas), que abren el PDF en otra pestaña.
  - Botón **"Cerrar pase de lista"**: modal con las notas finales y el aviso "Ya no se podrá modificar". Si quedan sin localizar, la advertencia en rojo: "Quedan N personas sin localizar".
  - **Cerrado**: todo en solo lectura, con quién y cuándo lo cerró y las notas; solo se puede imprimir.
- Refresca el detalle cada 10 s mientras esté abierto, por si dos brigadistas palomean a la vez desde distintos equipos.
- Errores: 409 "Ya hay un pase de lista abierto" (lleva al abierto) o "ya está cerrado" (recarga en solo lectura); `employeeId`: "X ya está en la lista".

## Pruebas manuales

1. Registra la entrada de un visitante con firma y anfitrión: el anfitrión ve "Tienes una visita" en su campana.
2. Intenta guardar sin firma: no deja.
3. Registra la salida con firma: el aviso del anfitrión queda "Ya salió".
4. Captura "jose" en el nombre: aparece la sugerencia con la empresa de su última visita.
5. Con empleados que checaron entrada (y uno que ya checó salida) y un visitante dentro, inicia un pase de lista: salen solo los que siguen dentro, agrupados por departamento, más el visitante.
6. Imprime en blanco: casillas vacías.
7. Palomea a varios y agrega a un contratista; el contador cambia.
8. Cierra el pase de lista: queda en solo lectura. Imprime: salen las palomitas y "Presentes: X de Y".
9. Inicia otro mientras uno está abierto: 409.
