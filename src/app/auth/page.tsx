import { notFound } from "next/navigation";
import { Suspense } from "react";
import LoginScreen from "@/components/login/LoginScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { getHostContext } from "@/lib/hostContext";

// El login del admin nunca se muestra en el host de una empresa, aunque una navegación se salte el proxy
async function AdminLogin() {
  const context = await getHostContext();
  if (context.type !== "admin") notFound();
  return <LoginScreen />;
}

export default function PageLogin() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <AdminLogin />
    </Suspense>
  );
}
