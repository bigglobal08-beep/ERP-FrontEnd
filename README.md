# ERP GI Administración (front)

Front del ERP multiempresa: panel del administrador (`admin.<BASE_DOMAIN>`) y app de cada empresa (`<slug>.<BASE_DOMAIN>`). Las reglas de trabajo, el stack y los patrones están en [CLAUDE.md](CLAUDE.md).

## Bitácora de cambios y pendientes

### 03/12/2026

**Cambios**

- **Contraseña temporal de empresa no se guardaba** (probado, funciona). Tras el login de empresa la cookie ya existe y el usuario sigue en `/auth` con el aviso de contraseña temporal. La server action del cambio es un POST a `/auth`, y `proxy.ts` lo redirigía a `/app`, así que nunca llegaba al back. Ahora la redirección de `/auth` a `/app` con sesión solo aplica a GET/HEAD, tanto en empresa como en admin. Archivo: `src/proxy.ts`.
- **Al cerrar sesión de empresa salía el login del admin** (fondo rojo). Un `redirect` desde una server action no pasa por `proxy.ts`, así que se pintaba `src/app/auth/page.tsx` (admin) en el host de la empresa. Ahora:
  - `tenantLogout` y `tenantLogoutSuspended` solo borran la cookie (`src/app/actions/tenantAuth-actions.ts`).
  - El cliente navega con carga completa: `UserAvatar.tsx` a `/auth` y `TemporaryPasswordCard.tsx` a `/auth?suspended=1`.
  - `src/app/auth/page.tsx` responde 404 si se abre desde el host de una empresa, aunque una navegación se salte el proxy.

**Pendientes**

- [ ] Probar en el navegador el cierre de sesión de empresa (debe salir el login azul con "Inicia sesión en tu empresa") y el de admin (login rojo).
- [ ] Revisar la sesión expirada de empresa: con un 401, `apiRequest` redirige a `/auth/expired` desde el servidor y podría caer en el mismo problema de no pasar por el proxy.
- [ ] Cobro a las empresas con Stripe (Billing): definir el modelo de cobro (por empresa, módulo o usuario; mensual o anual) antes de integrar. Ver la bitácora del back.


### 03/12/2026 (tarde)

**Cambios**

- **Eliminar elementos del menú lateral.** Botón rojo en cada elemento y submenú del editor (solo con `update.menu`), con confirmación. El back no deja eliminar si algún usuario (sin contar al admin principal) tiene el permiso del elemento o de sus submenús, y responde con quiénes lo tienen. Archivos: `src/components/menu/MenuManager.tsx` y la acción `deleteMenuItem` en `src/app/actions/menu-actions.ts`.
- **Dashboard y Configuración separados.**
  - `/app` es el **Dashboard**; por ahora solo tiene el título y un mensaje, para el contenido futuro.
  - `/app/settings` es **Configuración**: tarjetas fijas de **Menú lateral** (para llegar al editor aunque el menú de la base se borre) y **Facturación (SW sapien)**. Empresas, Usuarios, Módulos y Permisos se abren desde el menú lateral.
  - Los enlaces de "Configuración" (`AppShell.tsx` abajo del menú y `TopBarNav.tsx` en móvil) apuntan a `/app/settings`.
- **Vista de Facturación (SW sapien)** en `/app/settings/billing`. **Solo es interfaz: todavía no guarda.**
  - Pestañas: Conexión (ambiente, usuario y contraseña), Datos del emisor (RFC, razón social, régimen, código postal, serie, folio y envío por correo) y Certificado (CSD).
  - Los secretos nunca regresan al front: si ya están guardados, el campo vacío conserva el actual. El CSD (.cer, .key y contraseña) se pide completo.
  - Archivos: `src/components/settings/SwSapienSettings.tsx`, `src/schemas/swSapien.schema.ts`, `src/lib/swSapien/interface.ts` (modelo propuesto para el back) y `src/app/(auth)/app/settings/billing/page.tsx`.

**Pendientes**

- [ ] **Docker local:** el front llama al back desde dentro del contenedor, donde `localhost` es el propio contenedor. En el `.env` local poner `NEXT_PUBLIC_API_URL=http://host.docker.internal:4100`, reconstruir (`docker compose up -d --build`) y entrar por `http://admin.localhost:4200` y `http://<slug>.localhost:4200`. Staging y producción siguen con su URL pública.
- [ ] Actualizar `.env.example` con la opción de Docker local.
- [ ] Mostrar un mensaje claro cuando el back no responde. Hoy `getCurrentAdmin` lanza el error en el layout y sale la pantalla genérica "This page couldn't load".
- [ ] **Menú en la base** (compartida con staging): eliminar "Ajustes" (ya está en "Lo ven todos") y "Menú lateral" (primero pasarlo a "Lo ven todos"). Corregir permisos cruzados: Módulos tiene `view-menu.users` y Usuarios tiene `view-menu.menus`.
- [ ] **Facturación:** conectar el formulario al back cuando exista, habilitar "Probar conexión" y protegerla con un permiso propio (por ejemplo `settings.billing`). Hoy la tarjeta y la página las ven todos los admins.

### Pendiente: reglas de los módulos básicos del ERP

Antes de programar compras, ventas, inventario, productos y facturación hay que definir sus reglas de negocio con el equipo (datos, estados, qué afecta a qué, qué no se permite y permisos). El detalle y el orden sugerido están en la bitácora del README del back.

### 04/12/2026

**Cambios**

- **Facturación (SW sapien)** con un solo componente, `src/components/settings/SwSapienSettings.tsx`, que se usa en tres lugares, cada uno con sus server actions (el componente las recibe por props):
  - **GI Administración:** Configuración → Facturación (`/app/settings/billing`, acciones en `settings-actions.ts`). Permisos `view-card`, `list`, `create` y `update.settings.billing`.
  - **Una empresa desde el panel:** Empresas → (empresa) → pestaña **Facturación** (`CompanyInfoOne.tsx`, acciones en `companyBilling-actions.ts` ligadas a la empresa con `.bind`). Permisos `list`, `create` y `update.companies.billing`.
  - **El dueño de la empresa:** sección Facturación en su **Perfil** (`src/app/tenant/app/profile/page.tsx`, acciones en `tenantBilling-actions.ts`). Solo el usuario `owner` la ve.
- Pestañas del componente: **Conexión** (proveedor, ambiente, usuario y contraseña), **Datos del emisor**, **Certificado (CSD)** y **Facturas** (solo con configuración guardada).
- Botones: **Probar conexión**, **Timbrar factura de prueba** (solo en Pruebas, con CSD y permiso de editar; descarga el XML) y **Guardar configuración** (guarda y, si se eligieron archivos, sube el CSD).
- **Facturas:** lista de CFDI timbrados con su estatus (Vigente, Cancelación solicitada, Cancelada) y botón **Cancelar** con motivo del SAT; el motivo 01 pide el UUID que sustituye (`src/components/settings/CfdisPanel.tsx`, esquema en `src/schemas/cancelCfdi.schema.ts`).
- Los archivos del CSD pasan por la server action en base64 (`src/lib/swSapien/csd.ts`) y nunca se guardan en el ERP.

**Pendientes**

- [ ] Probar en el navegador la cancelación de `PRUEBA-1` en los tres lugares.
- [ ] Mostrar el PDF del CFDI y su descarga desde la lista de facturas.
- [ ] Actualizar el estatus de una cancelación solicitada cuando exista la consulta al SAT en el back.

---

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
