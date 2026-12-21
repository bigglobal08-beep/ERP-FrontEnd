# Prompt para el front: zona horaria por sucursal

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos.

Hoy la zona horaria es una sola, la de la empresa (Configuración de empleados → General → "Zona horaria"). Ahora **cada sucursal puede tener su propia zona** (ej. una tienda en Cancún, una hora adelante del Centro, o en Tijuana, dos horas atrás). Si la sucursal no tiene zona, usa la de la empresa.

- **Sus checadores y sus empleados la heredan.** El checador **no** tiene un campo de zona propio: muestra la de su sucursal, en solo lectura.
- El back ya calcula el día, los retardos, la salida, las horas extra y las faltas de cada empleado en la zona de **su** sucursal, cheque en el checador que cheque.
- Cada día de checadas guarda la zona con que se calculó. Cambiar la zona de la sucursal **no** recalcula días ya registrados: solo aplica a las checadas nuevas.

Reutiliza lo que ya existe:

- el selector de "Zona horaria" de Configuración → General (mismas opciones y etiquetas, ej. "Ciudad de México (Centro)");
- el formulario de Sucursales;
- el modal "Nuevo checador" / "Editar checador";
- la pantalla de Checadas;
- server actions con `runAction` y `apiRequest`, `Field*` con `info`, toasts y permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`.

## 1. Sucursales: campo "Zona horaria"

En `POST /tenant/branches` y `PATCH /tenant/branches/:id` hay un campo nuevo:

```ts
timezone: string | null; // ej. 'America/Cancun'. null o '' = la de la empresa
```

`GET /tenant/branches` y el detalle regresan `timezone: string | null`.

En el formulario de sucursal:

- Agrega el campo **Zona horaria** junto a los datos generales, con el mismo selector de Configuración → General.
- La primera opción es **"La de la empresa (Ciudad de México (Centro))"**, con el nombre de la zona de la empresa. Equivale a `null`, y es el valor por defecto al crear.
  - La zona de la empresa sale de `GET /tenant/admin-employees/settings` (`general.timezone`). Si el usuario no tiene acceso a esa configuración o la empresa no tiene el módulo de empleados, la opción dice solo "La de la empresa".
- `info` del campo: "Los checadores y empleados de esta sucursal checan con esta hora: retardos, salidas y faltas se calculan aquí. Cambiarla no recalcula días ya registrados."
- Al editar una sucursal que ya tiene checadas y cambiar la zona, muestra una confirmación antes de guardar: "Las checadas nuevas de esta sucursal se calcularán con la hora de {zona}. Los días ya registrados no cambian."
- Error 400 con `field: 'timezone'`: muéstralo en el campo. Mensaje del back: "La zona horaria no es válida (ej. America/Cancun)".
- **Permisos:** es el campo `timezone` del módulo `branches-tenants`, etiqueta "Zona horaria". Ocúltalo o bloquéalo igual que los demás campos de la sucursal según su acceso.
- En la lista de sucursales, si `timezone` no es null, muestra un chip discreto con la etiqueta de la zona (ej. "Cancún").

## 2. Checadores: zona en solo lectura

`GET /tenant/admin-employees/checkers`, el detalle, `POST` y `PATCH` regresan un campo nuevo:

```ts
timezone: string; // la de su sucursal o, si no tiene, la de la empresa. Siempre viene.
```

No se envía al crear ni al editar: el back lo ignora.

- **Modal "Nuevo checador" / "Editar checador":** debajo de "Sucursal", agrega un texto de solo lectura: **"Zona horaria: Cancún (de la sucursal)"** o **"Zona horaria: Ciudad de México (Centro) (de la empresa)"**.
  - Mientras eliges la sucursal en el modal, calcúlalo en el front: la `timezone` de la sucursal elegida (de la lista de sucursales) o, si es null o no hay sucursal, la de la empresa.
  - `info`: "La zona se configura en la sucursal".
  - Si el usuario puede editar sucursales, pon un enlace "Cambiar en Sucursales".
- **Lista de checadores:** muestra la zona junto a la sucursal solo si es distinta de la de la empresa (ej. "Tienda Cancún · Cancún").

## 3. App del checador (tablet)

`POST /tenant/checker/activate` (`data.checker.timezone`) y `GET /tenant/checker/me` (`data.timezone`) ahora regresan la zona de la sucursal del checador, no siempre la de la empresa.

- Revisa que el reloj de la tablet y la hora que se muestra al checar usen **ese** `timezone`, junto con `serverTime`. No uses la zona del navegador ni una fija.
- Si la tablet guarda el `timezone` al activarse, vuelve a leerlo de `GET /tenant/checker/me` al abrir la app: puede cambiar si editan la sucursal.

## 4. Checadas: hora en la zona del día

Cada día de `GET /tenant/admin-employees/attendance` trae un campo nuevo:

```ts
timezone: string; // zona con que se calculó ese día (la de la sucursal del empleado en ese momento)
```

- Formatea las horas de las checadas de **ese día** con `day.timezone`, no con la zona de la empresa ni con la del navegador. Así un retardo de Cancún a las 09:20 se ve "09:20", que es lo que el back comparó contra su horario.
- Si `day.timezone` es distinta de la zona de la empresa, muestra un chip pequeño junto a la fecha o al empleado: "Hora de Cancún". El `info` del chip: "Las horas de este día están en la zona de la sucursal del empleado".
- Si capturan una checada manual para ese día, el campo de hora se interpreta en `day.timezone`. Conviértela a ISO con esa zona antes de enviarla, y muestra la zona en el campo ("Hora de Cancún").

## Pruebas manuales

1. Crea la sucursal "Cancún" con zona `America/Cancun`. La lista muestra el chip "Cancún".
2. Crea un checador en esa sucursal: el modal dice "Zona horaria: Cancún (de la sucursal)". Uno sin sucursal dice "(de la empresa)".
3. Activa la tablet de Cancún: el reloj marca una hora más que el Centro.
4. Un empleado de la sucursal Cancún checa a las 09:03 hora de Cancún: en Checadas sale "09:03", A tiempo, con el chip "Hora de Cancún".
5. Quita la zona a la sucursal: el día del paso 4 sigue mostrándose en hora de Cancún.
6. Escribe una zona inválida desde la consola o el network: se ve el error en el campo.
