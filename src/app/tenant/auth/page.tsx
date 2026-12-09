import { tenantLogin } from "@/app/actions/tenantAuth-actions";
import LoginScreen from "@/components/login/LoginScreen";

// Se sirve en <slug>.<dominio>/auth por el rewrite de proxy.ts
export default function PageTenantLogin() {
  // No hay endpoint público con el nombre de la empresa: el texto es genérico
  return (
    <LoginScreen
      subtitle="Inicia sesión en tu empresa"
      tenantLoginAction={tenantLogin}
      variant="sky"
      showFooter
    />
  );
}
