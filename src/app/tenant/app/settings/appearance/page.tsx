import { redirect } from "next/navigation";

// Apariencia se movió al perfil de cada usuario: los enlaces guardados siguen sirviendo.
export default function AppearancePage() {
  redirect("/app/profile/appearance");
}
