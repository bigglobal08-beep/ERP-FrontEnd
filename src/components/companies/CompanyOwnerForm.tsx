"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { resetCompanyOwnerPassword, updateCompanyOwner } from "@/app/actions/companies-actions";
import IconLabel from "@/components/ui/IconLabel";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import SecretDialog from "@/components/ui/modal/SecretDialog";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import type { ICompanyOwner } from "@/lib/companies/interface";
import {
  companyOwnerSchema,
  toCompanyOwnerInput,
  type CompanyOwnerSchemaInput,
  type CompanyOwnerSchemaType,
} from "@/schemas/company-owner.schema";

type Values = CompanyOwnerSchemaInput;

// Zona fija: el servidor y el navegador muestran la misma hora
const dateTime = (value: string) => formatDateTimeIn(value, "America/Mexico_City");

const passwordStatus = (owner: ICompanyOwner, now: number) => {
  if (!owner.mustChangePassword) return "Ya eligió su propia contraseña.";
  const expires = owner.temporaryPasswordExpiresAt;
  if (!expires) return "Tiene una contraseña temporal sin cambiar.";
  return new Date(expires).getTime() <= now
    ? "Su contraseña temporal venció: genera una nueva."
    : `Tiene una contraseña temporal sin cambiar. Vence el ${dateTime(expires)}.`;
};

function OwnerFields({ companyId, owner, onReset }: { companyId: string; owner: ICompanyOwner; onReset: () => void }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const methods = useZodForm(companyOwnerSchema, { defaultValues: { name: owner.name, email: owner.email } });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: CompanyOwnerSchemaType) => {
    const input = toCompanyOwnerInput(values, owner);
    if (!Object.keys(input).length) return;
    if (input.email) {
      const confirmed = await modalConfirm(
        `${owner.name} entrará con ${input.email}; ${owner.email} dejará de servir. Su contraseña no cambia.`,
        { title: "¿Cambiar el correo del administrador?", confirmText: "Cambiar" },
      );
      if (!confirmed) return false;
    }
    const res = await withLoading(updateCompanyOwner(companyId, input), "Guardando usuario administrador...");
    if (!res.success) {
      // useActionError solo marca campos con 400: el 409 de correo repetido se trata igual
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} readMode>
      <p className="text-base-content/70 text-sm">Es el usuario principal de la empresa: tiene todos los permisos.</p>
      <FormFields
        // Funciona en solo lectura: no depende de estar editando
        footer={
          <div className="mt-4 flex flex-col gap-4">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium"><IconLabel>Último acceso</IconLabel></dt>
                <dd className="text-base-content/70">{owner.lastLoginAt ? dateTime(owner.lastLoginAt) : "Nunca ha entrado"}</dd>
              </div>
              <div>
                <dt className="font-medium"><IconLabel>Último cambio de contraseña</IconLabel></dt>
                <dd className="text-base-content/70">
                  {owner.passwordChangedAt ? dateTime(owner.passwordChangedAt) : "Nunca la ha cambiado"}
                </dd>
              </div>
            </dl>
            <div className="border-base-300 rounded-box flex flex-wrap items-center justify-between gap-2 border p-4">
              <div className="min-w-0 text-sm">
                <p className="font-medium">Contraseña</p>
                <p className="text-base-content/60">{passwordStatus(owner, now)}</p>
              </div>
              <button type="button" className="btn btn-sm" onClick={onReset}>
                <KeyRound className="size-4" aria-hidden="true" />
                Restablecer contraseña
              </button>
            </div>
          </div>
        }
      >
        <FormGroup md={2}>
          <FieldText<Values> name="name" label="Nombre *" maxLength={120} />
          <FieldText<Values> name="email" label="Correo *" inputMode="email" hint="Con él entra al sistema" />
        </FormGroup>
      </FormFields>
    </FormLayout>
  );
}

/** Ficha → Usuario administrador: nombre, correo y contraseña temporal del usuario principal de la empresa. */
export default function CompanyOwnerForm({ companyId, owner }: { companyId: string; owner: ICompanyOwner }) {
  const router = useRouter();
  const showError = useActionError();
  // Contraseña recién generada: solo vive aquí mientras el diálogo está abierto
  const [secret, setSecret] = useState<string | null>(null);

  const reset = async () => {
    const confirmed = await modalConfirm(
      `Se generará una contraseña temporal para ${owner.name}. La actual dejará de servir y se cerrarán sus sesiones.`,
      { title: "¿Restablecer la contraseña?", confirmText: "Restablecer" },
    );
    if (!confirmed) return;
    const res = await withLoading(resetCompanyOwnerPassword(companyId), "Generando...");
    if (!res.success) {
      await showError(res);
      return;
    }
    setSecret(res.dataExtra?.temporaryPassword as string);
  };

  return (
    <>
      {/* La key toma los datos nuevos al guardar; el diálogo va fuera para que no lo cierre */}
      <OwnerFields key={`${owner.name}|${owner.email}`} companyId={companyId} owner={owner} onReset={reset} />
      {secret && (
        <SecretDialog
          title="Contraseña temporal"
          message="Entrégasela al administrador por un medio seguro: entra con ella y el sistema le pide cambiarla. Vence en 7 días."
          secret={secret}
          onClose={() => {
            setSecret(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
