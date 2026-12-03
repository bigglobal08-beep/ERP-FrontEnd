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
