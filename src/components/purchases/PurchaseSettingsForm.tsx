"use client";

import { useRouter } from "next/navigation";
import { z } from "zod";
import { updatePurchaseSettings } from "@/app/actions/purchases-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { IPurchaseSettings } from "@/lib/purchases/interface";

// Mismas reglas que el validador del back (purchaseSettingsSchema)
const schema = z.object({
  overReceiptTolerance: z.number("Indica el porcentaje").min(0, "No puede ser negativo").max(100, "Máximo 100 %"),
  allowCloseShortage: z.boolean(),
});
type Values = z.input<typeof schema>;

/** Configuración de Compras. Abre en solo lectura; Editar habilita los campos. */
export default function PurchaseSettingsForm({ settings, canEdit, fieldAccess }: { settings: IPurchaseSettings; canEdit: boolean; fieldAccess?: FieldAccess }) {
  const router = useRouter();
  const methods = useZodForm(schema, {
    defaultValues: { overReceiptTolerance: settings.overReceiptTolerance, allowCloseShortage: settings.allowCloseShortage },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: z.output<typeof schema>) => {
    const res = await withLoading(updatePurchaseSettings(values), "Guardando configuración...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} readMode canEdit={canEdit} fieldAccess={fieldAccess} resetAfterSave={false}>
      <FormFields>
        <div className="flex flex-col gap-6">
          <FormGroup title="Recepción de compras" description="Qué se acepta cuando el proveedor entrega distinto a lo pedido." md={2}>
            <FieldNumber<Values>
              name="overReceiptTolerance"
              label="Excedente aceptado (%)"
              decimals={2}
              hint="Cuánto de más se acepta sobre lo pedido de cada renglón (0 = nada de más)"
            />
            <FieldBoolean<Values>
              name="allowCloseShortage"
              label="Permitir cerrar lo que el proveedor no entregó"
              variant="toggle"
              hint="Si no, la orden queda abierta (recibida parcial) hasta que llegue. Pide motivo y la acción en los permisos"
            />
          </FormGroup>
        </div>
      </FormFields>
    </FormLayout>
  );
}
