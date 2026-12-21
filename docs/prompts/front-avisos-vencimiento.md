# Prompt para el front: avisos de documentos por vencer, correos de RH y campana del ERP

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos.

El back ya avisa cuando un documento del expediente (ej. la INE) está por vencer o venció:

- **A quién:** a quien subió el archivo vigente. Le llega a la **campana de su usuario del ERP** y por **correo**.
- **Cuándo:** los días configurables en Configuración → Expediente (por defecto 30 y 7 días antes y el día que vence), a partir de una hora.
- **Correo:** sale con la configuración nueva de **Correos de RH**: servidor propio de RH o el de la empresa, copias fijas y una plantilla editable con variables.
- **Pantalla nueva:** "Documentos por vencer", de toda la empresa, con Excel.

Reutiliza lo que ya existe:

- la campana del portal (`/tenant/me/notifications`);
- las pestañas de Configuración de empleados;
- la pantalla Ajustes › Correo (mismos campos de SMTP);
- el expediente del empleado (pestaña Documentos);
- server actions con `runAction` y `apiRequest`, `Field*` con `info`, tablas con filtros y paginación, descarga de Excel como en Bonos y vales, toasts y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`; los demás (403, 409, 502) se muestran con su `message`.

## 1. Campana del ERP (todos los usuarios)

Hasta ahora la campana solo existía para empleados (`/tenant/me/notifications`). Ahora cualquier usuario del ERP tiene la suya:

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/tenant/notifications?page&limit&status` | lista; `dataExtra.pending` = sin leer |
| GET | `/tenant/notifications/count` | `{ pending }` |
| POST | `/tenant/notifications/read-all` | `{ updated }` |
| POST | `/tenant/notifications/:id/read` | el aviso |

- Si el usuario está ligado a un empleado activo, la lista **también trae los avisos de su empleado** (firmas pendientes y resultados). En el ERP usa **siempre** `/tenant/notifications` para la campana del encabezado. `/tenant/me/notifications` se queda para el portal del empleado (sesión con NIP).
- El aviso tiene un campo nuevo, `employeeId: string | null` (el empleado del que trata), y un `kind` nuevo:

```ts
type Notification = {
  id: string;
  kind: 'signature' | 'result' | 'docExpiring';
  ref: { type: 'permit' | 'vacation' | 'overtime' | 'absenceAct' | 'penalty' | 'certificate' | 'employeeDoc'; id: string };
  employeeId: string | null;
  slot: string | null;
  title: string;    // 'Documento por vencer' | 'Documento vencido'
  message: string;  // 'Identificación oficial (INE) de Ana López (núm. 25) vence en 7 días (20/01/2027)'
  status: 'pending' | 'read' | 'complete';
  createdAt: string;
  readAt: string | null;
  completedAt: string | null;
};
```

- `docExpiring`:
  - ícono de documento: ámbar si el título dice "por vencer", rojo si dice "vencido";
  - al hacer clic, márcalo como leído y abre el expediente del empleado (`employeeId`) en la pestaña Documentos;
  - `status: 'complete'` = ya se renovó o se quitó: muéstralo atenuado con la etiqueta "Renovado".
- Contador de la campana: `GET /tenant/notifications/count`, con el mismo refresco que ya usa el portal.

## 2. Configuración → pestaña "Expediente"

Es la sección nueva `record` de `GET/PATCH /tenant/admin-employees/settings` (se manda completa):

```ts
record: {
  expiryNoticeDays: number[]; // 1 a 5 valores de 0 a 365, sin repetir; el back los guarda de mayor a menor
  noticeAt: string;           // 'HH:mm', hora de la empresa
}
```

- **"Avisar antes de que venza"**: chips editables con los días (ej. "30 días", "7 días", "El día que vence" para 0), con botón "Agregar aviso" (máximo 5).
  - `info`: "A quien subió el documento le llega un aviso en su campana y por correo. Cada aviso sale una sola vez. El mayor también marca desde cuándo un documento sale 'Por vencer'."
- **"Hora de los avisos"**: selector de hora. `info`: "A partir de esta hora (zona de la empresa) salen los avisos del día."
- **Permisos:** campo `record` de `admin-employees-config`, etiqueta "Expediente (avisos de vencimiento)".
- Errores:
  - `field: 'record.expiryNoticeDays'`: "Hay días de aviso repetidos", "Son máximo 5 avisos", "Agrega al menos un aviso".

## 3. Configuración → pestaña "Correos"

Endpoints propios (no van en `/settings`):

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/tenant/admin-employees/settings/emails` | configuración |
| PATCH | `/tenant/admin-employees/settings/emails` | guardar (lo que viene cambia) |
| POST | `/tenant/admin-employees/settings/emails/preview` | vista previa con datos de ejemplo |
| POST | `/tenant/admin-employees/settings/emails/test` | mandar una prueba |

```ts
type RhEmailSettings = {
  enabled: boolean;     // switch "Enviar correos de RH"
  ownSmtp: boolean;     // true = servidor propio de RH; false = el de la empresa (Ajustes › Correo)
  smtp: { host: string; port: number; secure: boolean; user: string | null; hasPassword: boolean; fromName: string; fromEmail: string; replyTo: string | null };
  cc: string[];         // copias fijas (máximo 10)
  templates: { docExpiring: { enabled: boolean; subject: string; body: string } };
  defaultTemplates: { docExpiring: { enabled: boolean; subject: string; body: string } }; // texto de fábrica
  companySmtp: { configured: boolean; fromEmail: string | null };
  variables: { docExpiring: { key: string; label: string; example: string }[] };
  updatedAt: string | null;
};
```

Diseño de la pestaña:

1. **"Enviar correos de RH"** (switch `enabled`). Apagado, la campana sigue funcionando.
2. **"Servidor"**, con dos opciones (radio `ownSmtp`):
   - "El de la empresa (`companySmtp.fromEmail`)". Si `companySmtp.configured` es false, muestra la opción deshabilitada con el texto "La empresa no tiene correo configurado: lo configura el dueño en Ajustes › Correo".
   - "Uno propio de RH": muestra los mismos campos de Ajustes › Correo (servidor, puerto, TLS, usuario, contraseña, nombre del remitente, correo remitente, responder a).
     - La contraseña nunca llega: si `hasPassword` es true, muestra "••••••• (guardada)". Mándala vacía para conservarla.
     - Al guardar, manda `smtp` completo.
3. **"Copias"** (`cc`): campo de correos tipo chips. `info`: "Reciben copia de todos los correos de RH."
4. **"Plantillas"**: por ahora una tarjeta, **"Documento por vencer"** (`templates.docExpiring`):
   - switch "Enviar este correo";
   - Asunto y Texto (textarea);
   - debajo, las variables de `variables.docExpiring` como botones que insertan `{clave}` en la posición del cursor, con su `label` como tooltip;
   - **Vista previa** a la derecha: `POST .../preview` con `{ template: 'docExpiring', subject, body }` del borrador (con debounce de 500 ms). Muestra `data.subject` y `data.html` en un iframe con `sandbox` (sin scripts);
   - botón **"Restaurar texto de fábrica"**: confirma y pone en el borrador el asunto y el texto de `defaultTemplates.docExpiring` (se guarda con el botón Guardar).
5. **"Enviar prueba"**: modal con un correo (por defecto el del usuario). `POST .../test` con `{ template: 'docExpiring', to }`. Usa lo **guardado**: si hay cambios sin guardar, avisa "Guarda primero para probar con estos cambios". 200 → toast "Correo de prueba enviado a …"; 409 o 502 → muestra el `message`.

- **Permisos:** campo `emails` de `admin-employees-config`, etiqueta "Correos de RH (servidor y plantillas)". Si está oculto, no muestres la pestaña (el GET responde 403).
- Errores del PATCH:
  - `smtp.host`, `smtp.fromEmail`, `smtp.fromName` y `smtp.password`: en su campo;
  - `ownSmtp`: "La empresa no tiene correo configurado…", junto a la opción;
  - `templates.docExpiring.subject` o `.body`: "La variable {x} no existe. Usa: …", debajo del campo.

## 4. Pantalla "Documentos por vencer"

Ruta sugerida: `/app/admin-employees/expiring-documents`. Permiso: `admin-employees-records`, `read` (el mismo del expediente).

`GET /tenant/admin-employees/expiring-documents?page&limit&status&departmentId&branchId&search`

```ts
type ExpiringDoc = {
  id: string;
  type: { id: string; name: string };
  expiresAt: string | null;        // YYYY-MM-DD
  status: 'expired' | 'expiring' | 'noExpiry';
  daysToExpire: number | null;     // negativo = vencido
  notes: string | null;
  uploadedBy: { userId: string | null; name: string; at: string } | null;
  lastNotice: { days: number; at: string } | null; // último aviso enviado
  employee: { id: string; employeeNumber: number; name: string; department: { id: string; name: string } | null; branch: { id: string; name: string } | null };
};
// dataExtra.summary: { expired: number; expiring: number; noExpiry: number } (con los filtros, sin el de status)
```

- Arriba, tres tarjetas con el resumen: **Vencidos** (rojo), **Por vencer** (ámbar) y **Sin fecha** (gris). Al hacer clic filtran por `status`; otro clic quita el filtro.
- Filtros: buscar (nombre o número), Departamento y Sucursal (solo si la empresa tiene Sucursales).
- Columnas: Empleado (número y nombre, enlace a su expediente), Documento, Vence (DD/MM/AAAA), Estado (chip con "Vence en 5 días", "Venció hace 3 días", "Vence hoy" o "Sin fecha"), Subió, Último aviso ("Aviso de 7 días · 15/01"), Notas.
- Botón **"Descargar Excel"**: `GET /tenant/admin-employees/expiring-documents/export` con los mismos filtros, sin page ni limit. Archivo `documentos-por-vencer.xlsx`.
- Vacío: "No hay documentos vencidos ni por vencer".
- Agrégala al menú de Administración de empleados, junto a Empleados, con el ícono de documento con reloj.

## Pruebas manuales

1. Configuración → Correos: activa con servidor propio, guarda (la contraseña queda como "guardada") y manda una prueba.
2. Edita la plantilla con `{jefe}`: sale el error en el campo. Con variables válidas, la vista previa se actualiza.
3. Configuración → Expediente: deja 30, 7 y 0 a las 08:00.
4. Sube una INE que venza en 5 días. Al siguiente cron (cada 15 min, después de las 08:00), tu campana muestra "Documento por vencer" y llega el correo. Al hacer clic se abre el expediente del empleado.
5. Cambia la fecha de vencimiento de esa INE: el aviso queda "Renovado".
6. Documentos por vencer: aparece en "Por vencer"; filtra por departamento y descarga el Excel.
