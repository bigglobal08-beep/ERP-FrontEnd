import { Suspense } from "react";
import { removeOwnPhoto, saveOwnPhoto } from "@/app/actions/auth-actions";
import IconLabel from "@/components/ui/IconLabel";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import ProfilePhoto from "@/components/profile/ProfilePhoto";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { getCurrentAdmin } from "@/lib/session";

async function ProfileView() {
  const admin = await getCurrentAdmin();

  return (
    <>
      <PageTitle title={admin.name} />
      <ProfilePhoto name={admin.name} photoUrl={admin.photoUrl} saveAction={saveOwnPhoto} removeAction={removeOwnPhoto} />
      <dl className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-base-content/60 text-xs"><IconLabel>Correo</IconLabel></dt>
          <dd className="font-medium break-words">{admin.email}</dd>
        </div>
        <div>
          <dt className="text-base-content/60 text-xs"><IconLabel>Estatus</IconLabel></dt>
          <dd>
            <StatusBadge active={admin.active} />
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60 text-xs"><IconLabel>Permisos</IconLabel></dt>
          <dd className="font-medium">{admin.permissions.length}</dd>
        </div>
      </dl>
      <ChangePasswordForm />
    </>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <ProfileView />
    </Suspense>
  );
}
