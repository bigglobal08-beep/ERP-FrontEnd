import AuthCardScreen from "@/components/login/AuthCardScreen";
import ForgotPasswordForm from "@/components/login/ForgotPasswordForm";

// <slug>.<dominio>/auth/forgot (rewrite de proxy.ts): pide el enlace para restablecer la contraseña
export default function PageForgotPassword() {
  return (
    <AuthCardScreen title="Contraseña" subtitle="¿La olvidaste? Te mandamos un enlace">
      <ForgotPasswordForm />
    </AuthCardScreen>
  );
}
