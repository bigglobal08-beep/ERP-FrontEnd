# Prompt para el front: avisos del tablero de los checadores

Lee primero `CLAUDE.md` y `AGENTS.md` de este repo y síguelos.

El back ya tiene los **avisos del tablero**: lo que muestran los checadores (tablets) mientras esperan una checada.

- RH publica avisos con título, texto e imagen opcional, para todos los checadores o para algunos, con fechas opcionales de inicio y fin.
- Si un checador tiene **varios avisos vigentes, los muestra en carrusel**. Si no tiene ninguno, **solo muestra el reloj**.
- El estado se calcula por fechas en el back: no hay que activar ni vencer nada a mano.

Son dos partes:

1. la pantalla de RH en el ERP;
2. el carrusel en la app de la tablet (`src/components/checkerDevice/`).

Reutiliza lo que ya existe:

- tablas con filtros y paginación, modales de alta y edición, `Field*` con `info`, toasts, confirmaciones;
- la subida de imagen con bytes crudos, como en la galería de productos o en los logos de Formatos;
- server actions con `runAction` y `apiRequest`, y los permisos de `src/lib/tenantAuth/access.ts`.

Respuestas: `{ status, message, data, error?, dataExtra? }`. Los errores de validación vienen en `error: [{ field, message }]`; los demás (404, 409, 413, 415) se muestran con su `message`.

## 1. Pantalla "Avisos del tablero" (RH)

- Ruta: `/app/admin-employees/checker-notices`.
- Permiso: `admin-employees-checker-notices`, con `read`, `create`, `update` y `delete`.
- Agrégala al menú de Administración de empleados, junto a Checadores, con un ícono de megáfono.

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/tenant/admin-employees/checker-notices?page&limit&status&checkerId&search` | lista; `dataExtra.summary` |
| GET | `/tenant/admin-employees/checker-notices/:id` | detalle |
| POST | `/tenant/admin-employees/checker-notices` | publicar (JSON) |
| PATCH | `/tenant/admin-employees/checker-notices/:id` | editar (solo lo que cambia) |
| DELETE | `/tenant/admin-employees/checker-notices/:id` | eliminar (también borra la imagen) |
| PUT | `/tenant/admin-employees/checker-notices/:id/image` | subir o reemplazar la imagen: bytes con su `Content-Type` (`image/jpeg`, `image/png` o `image/webp`, máximo 2 MB) |
| DELETE | `/tenant/admin-employees/checker-notices/:id/image` | quitar la imagen |

```ts
type CheckerNotice = {
  id: string;
  title: string;            // 1 a 80
  text: string;             // hasta 500, puede ir vacío
  imageUrl: string | null;  // URL firmada (1 h)
  image: { contentType: string; size: number; updatedAt: string } | null;
  allCheckers: boolean;     // true = se muestra en todos (checkerIds vacío)
  checkers: { id: string; name: string }[];
  startsAt: string | null;  // ISO; null = desde que se publica
  endsAt: string | null;    // ISO; null = sin fin
  active: boolean;          // false = pausado
  status: 'live' | 'scheduled' | 'expired' | 'paused';
  createdAt: string;
  updatedAt: string;
};
// dataExtra.summary: { live, scheduled, expired, paused } (respeta checkerId y search, no status)
```

Body de POST y PATCH:

```ts
{
  title: string;
  text?: string;
  checkerIds?: string[];     // [] = todos
  startsAt?: string | null;  // ISO con zona, ej. '2027-01-05T08:00:00-06:00'
  endsAt?: string | null;
  active?: boolean;          // por defecto true
}
```

Diseño:

- **Pestañas con contador** (de `summary`): **Mostrándose** (`live`), **Programados** (`scheduled`), **Pausados** (`paused`) y **Terminados** (`expired`), más **Todos**. Cada pestaña filtra por `status`.
- Filtros: buscar (título o texto) y **Checador** (`checkerId`, con el catálogo de `GET /tenant/admin-employees/checkers?active=true`). Con un checador elegido salen sus avisos y los de "todos".
- **Tarjetas** en lugar de tabla, porque se parecen a lo que ve la tablet. Cada tarjeta lleva:
  - la miniatura de la imagen, el título y el texto recortado;
  - el chip de estado: verde "Mostrándose", azul "Programado", gris "Pausado", gris claro "Terminado";
  - "En todos los checadores" o los nombres de los checadores;
  - las fechas: "Del 10/12 08:00 al 20/12 00:00", "Desde el 10/12 08:00" o "Sin fecha de fin".
- Acciones por tarjeta: Editar, **Pausar / Reanudar** (`PATCH { active }`) y Eliminar (con confirmación: "El aviso deja de mostrarse y se borra su imagen").
- **Modal "Nuevo aviso" / "Editar aviso"**:
  - **Título** y **Texto** (textarea con contador de 500).
  - **Dónde se muestra**: radio "En todos los checadores" o "En checadores específicos" (multiselect de checadores activos).
    - `info`: "En todos incluye los checadores que se den de alta después."
    - Al editar, los checadores archivados que ya tenía aparecen como "(archivado)"; si los dejas, el back los acepta.
  - **Inicio**: "Ahora" o fecha y hora. **Fin**: "Sin fin" o fecha y hora.
    - Las horas se capturan en la **zona de la empresa** (`general.timezone` de la configuración de empleados) y se mandan en ISO con esa zona.
    - `info` del Fin: "A esa hora deja de mostrarse solo."
  - **Imagen** (opcional): selector con vista previa (JPG, PNG o WebP, máximo 2 MB). Se sube **después** de guardar el aviso, con `PUT .../:id/image`; si falla, avisa sin perder el aviso. En edición, "Quitar imagen" llama `DELETE .../:id/image`.
  - **Vista previa** a la derecha con el mismo diseño de la tablet (sección 2), para ver cómo queda.
- Errores en el campo:
  - `endsAt`: "La fecha de fin debe ser después de la de inicio" o "La fecha de fin ya pasó";
  - `checkerIds`: "Uno de los checadores no existe" o "El checador X está archivado".
- Vacío: "No hay avisos. Publica uno para mostrarlo en los checadores".

## 2. La tablet: carrusel de avisos

En `src/components/checkerDevice/`:

- Agrega en `checkerApi.ts` `fetchCheckerNotices(apiUrl, token)` → `GET /tenant/checker/notices`, con el token del checador. Necesitas también `dataExtra`: si `call` no lo regresa, extiéndelo sin romper a los que ya lo usan.

```ts
type CheckerNoticeSlide = { id: string; title: string; text: string; imageUrl: string | null };
// data: CheckerNoticeSlide[] en orden del carrusel
// dataExtra.nextChangeAt: string | null  // cuándo empieza o termina alguno
```

- **Cuándo pedirlos:**
  - al abrir la app;
  - cada 15 minutos (por si RH publicó o editó algo);
  - a la hora de `nextChangeAt` (programa un `setTimeout`; si es `null`, solo cada 15 min);
  - al reconectarse.
  Sin conexión, sigue mostrando los últimos que recibió: guárdalos en memoria o en `localStorage`, pero **sin pasar de su `endsAt`**. Como `endsAt` no llega en el slide, al llegar a `nextChangeAt` sin conexión vacía la lista.
- **Diseño:**
  - Con avisos: el área de avisos ocupa la zona libre junto al teclado y el reloj. Muestra la imagen (`object-fit: cover`) si la hay, el título grande y el texto debajo. Sin imagen, una tarjeta con fondo del color primario del tema.
  - Con varios avisos: rotan cada **10 segundos** con un fundido suave e indicadores de puntos.
  - **Sin avisos (`data` vacío): no muestres nada en esa área. Solo el reloj, centrado como ahora.**
- Las imágenes vienen con URL firmada que vale 12 h. Si una falla al cargar, muestra la tarjeta sin imagen.
- El carrusel **nunca** debe tapar el teclado del NIP ni el resultado de la checada. Mientras alguien captura su número, pausa la rotación.

## Pruebas manuales

1. Publica "Posada" para todos, sin fechas: sale en Mostrándose, y en la tablet aparece en menos de 15 min (o al recargar).
2. Publica "Inventario" solo para un checador, con inicio dentro de 5 min. Sale en Programados; en esa tablet aparece solo a esa hora, sin recargar, y en otra tablet no aparece.
3. Con los dos vigentes, el carrusel rota cada 10 s.
4. Pausa "Posada": deja de mostrarse en el siguiente refresco.
5. Sube una imagen JPG de 3 MB: error 413 con su mensaje. Sube una de 500 KB: se ve en la tarjeta y en la tablet.
6. Elimina todos los avisos: la tablet solo muestra el reloj.
7. Fecha de fin antes del inicio: el error sale debajo de Fin.
