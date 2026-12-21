"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { createCertificate, fetchCertificates } from "@/app/actions/certificates-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldChoice from "@/components/ui/form/FieldChoice";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldDays from "@/components/ui/form/FieldDays";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  CERTIFICATE_SANCTION_LABELS,
  DISCOUNT_SOURCE_LABELS,
  NO_ARTICLES_TEXT,
  sanctionText,
  SUSPENSION_DAYS_INFO,
  type ICertificate,
} from "@/lib/adminEmployees/certificates";
import type { IEmployeeSettingsSections } from "@/lib/adminEmployees/interface";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { certificateSchema, type CertificateSchemaInput, type CertificateSchemaType } from "@/schemas/certificate.schema";
import { searchEmployeeOptions } from "../employeeOptions";

type CertificatesConfig = IEmployeeSettingsSections["certificates"];

/** Busca empleados activos sin el de la constancia. */
const searchWithout = (employeeId: string | null) => async (search: string) =>
  (await searchEmployeeOptions(search)).filter((option) => option.value !== employeeId);

/** "09/12/2026 — Artículo 12, fracción III — Descuento de $500.00 del bono". */
const backgroundLabel = (certificate: ICertificate) =>
  [formatShortDate(certificate.eventDate), certificate.article, sanctionText(certificate.sanction)].filter(Boolean).join(" — ");

/**
 * Nueva constancia (solo RH). config: Configuración → Constancias (null si no se pudo leer: entonces los testigos y el
 * artículo los revisa solo el back). Cuenta desde que se crea; no se edita.
 */
export default function CreateCertificateDialog({
  config,
  today,
  onClose,
  onCreated,
}: {
  config: CertificatesConfig | null;
  today: string;
  onClose: () => void;
  onCreated: (certificate: ICertificate) => void;
}) {
  // Sin configuración se piden testigos solo si se capturan (el back dice cuántos)
  const withWitnesses = config ? config.requireSignatures && config.witnesses > 0 : true;
  const methods = useZodForm(certificateSchema(today, config?.requireSignatures ? config.witnesses : null), {
    defaultValues: {
      employeeId: "",
      eventDate: today,
      eventTime: "",
      place: "",
      facts: "",
      article: null,
      involvedIds: [],
      backgroundIds: [],
      witnessIds: [],
      sanction: { type: "none", amount: null, discountFrom: null, days: [], paid: false },
      notes: "",
    },
  });
  const showError = useActionError(methods.setError);
  const [employeeId, sanctionType] = useWatch({ control: methods.control, name: ["employeeId", "sanction.type"] });
  // Constancias anteriores del empleado elegido (sin las canceladas); null mientras no hay empleado
  const [background, setBackground] = useState<ICertificate[] | null>(null);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);

  const onEmployee = async (id: string | null) => {
    methods.setValue("backgroundIds", []);
    // El empleado no puede ser testigo ni involucrado
    if (id) {
      methods.setValue("witnessIds", methods.getValues("witnessIds").filter((witness) => witness !== id));
      methods.setValue("involvedIds", methods.getValues("involvedIds").filter((person) => person !== id));
    }
    setBackground(id ? [] : null);
    setBackgroundError(null);
    if (!id) return;
    const res = await fetchCertificates({ employeeId: id, limit: 100 });
    if (!res.success) return setBackgroundError(res.message);
    setBackground((res.data ?? []).filter((certificate) => certificate.status !== "cancelled"));
  };

  const onSubmit = async (values: CertificateSchemaType) => {
    const signed = config?.requireSignatures ?? true;
    const ok = await modalConfirm(
      signed
        ? "A cada firmante le llega un aviso para firmar. Cuenta desde que se crea y no se edita: si hay un error, se cancela y se crea otra."
        : "Queda registrada al crearla y su PDF va directo al expediente. No se edita: si hay un error, se cancela y se crea otra.",
      { title: "¿Crear la constancia?", confirmText: "Crear" },
    );
    if (!ok) return false;
    const { sanction } = values;
    const res = await withLoading(
      createCertificate({
        employeeId: values.employeeId,
        eventDate: values.eventDate,
        eventTime: values.eventTime,
        place: values.place,
        facts: values.facts,
        article: values.article || null,
        involvedIds: values.involvedIds,
        backgroundIds: values.backgroundIds,
        ...(withWitnesses ? { witnessIds: values.witnessIds } : {}),
        sanction:
          sanction.type === "discount"
            ? { type: "discount", amount: sanction.amount ?? 0, discountFrom: sanction.discountFrom ?? "bonus" }
            : sanction.type === "days"
              ? { type: "days", days: sanction.days, paid: sanction.paid }
              : { type: "none" },
        notes: values.notes || null,
      }),
      "Creando constancia...",
    );
    if (res.success && res.data) {
      onClose();
      onCreated(res.data);
      return;
    }
    // 409: un día de suspensión ya está en otra constancia (se queda abierto para elegir otro)
    if (res.status === 409) {
      await modalError(res.message);
      return false;
    }
    // 400 con campo va a su campo; sin campo (falta configurar Aprobadores) sale en un modal
    await showError(res);
    return false;
  };

  const articles = config?.articles ?? [];

  return (
    <FormDialog title="Nueva constancia" onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FormGroup md={2}>
          <FieldMany2one<CertificateSchemaInput>
            name="employeeId"
            label="Empleado *"
            options={[]}
            loadOptions={searchEmployeeOptions}
            allowClear
            placeholder="Busca por nombre o número"
            onChange={(value) => void onEmployee(value)}
          />
          <div className="grid grid-cols-2 gap-x-3">
            <FieldDate<CertificateSchemaInput> name="eventDate" label="Fecha de los hechos *" max={today} />
            <FieldText<CertificateSchemaInput> name="eventTime" label="Hora *" type="time" />
          </div>
        </FormGroup>
        <FieldText<CertificateSchemaInput> name="place" label="Lugar *" maxLength={300} />
        <FieldTextarea<CertificateSchemaInput> name="facts" label="Hechos *" maxLength={3000} rows={4} />

        <FormGroup md={2}>
          {articles.length ? (
            <FieldSelect<CertificateSchemaInput>
              name="article"
              label="Artículo del reglamento"
              options={articles.map((article) => ({ value: article, label: article }))}
              placeholder="Sin artículo"
            />
          ) : (
            <div>
              <p className="mb-1 text-sm font-medium">Artículo del reglamento</p>
              <p className="text-base-content/60 text-sm">
                {config ? NO_ARTICLES_TEXT : "No se pudo leer el catálogo de artículos (pide permiso de ver Configuración)."}
              </p>
            </div>
          )}
          <FieldMany2many<CertificateSchemaInput>
            name="involvedIds"
            label="Involucrados"
            options={[]}
            loadOptions={searchWithout(employeeId || null)}
            max={20}
            placeholder="Busca por nombre o número"
          />
        </FormGroup>

        <ConditionalRender cond={background != null}>
          {background && background.length > 0 ? (
            <FieldChoice<CertificateSchemaInput>
              name="backgroundIds"
              label="Antecedentes"
              options={background.map((certificate) => ({ value: certificate.id, label: backgroundLabel(certificate) }))}
            />
          ) : (
            <div className="mb-2">
              <p className="mb-1 text-sm font-medium">Antecedentes</p>
              <p className={`text-sm ${backgroundError ? "text-error" : "text-base-content/60"}`}>
                {backgroundError ?? "El empleado no tiene constancias anteriores."}
              </p>
            </div>
          )}
        </ConditionalRender>

        <ConditionalRender cond={withWitnesses}>
          <FieldMany2many<CertificateSchemaInput>
            name="witnessIds"
            label="Testigos *"
            hint={config ? `Exactamente ${config.witnesses}` : "Los que pide Configuración → Constancias"}
            options={[]}
            loadOptions={searchWithout(employeeId || null)}
            max={config?.witnesses ?? 4}
            placeholder="Busca por nombre o número"
          />
        </ConditionalRender>

        <FieldRadio<CertificateSchemaInput>
          name="sanction.type"
          label="Sanción *"
          orientation="horizontal"
          options={[
            { value: "none", label: CERTIFICATE_SANCTION_LABELS.none },
            { value: "discount", label: CERTIFICATE_SANCTION_LABELS.discount },
            { value: "days", label: "Días de suspensión" },
          ]}
        />
        <ConditionalRender cond={sanctionType === "discount"}>
          <FormGroup md={2}>
            <FieldNumber<CertificateSchemaInput> name="sanction.amount" label="Monto *" widget="monetary" />
            <FieldRadio<CertificateSchemaInput>
              name="sanction.discountFrom"
              label="De dónde *"
              orientation="horizontal"
              options={[
                { value: "bonus", label: DISCOUNT_SOURCE_LABELS.bonus },
                { value: "salary", label: DISCOUNT_SOURCE_LABELS.salary },
              ]}
            />
          </FormGroup>
          <p className="text-base-content/60 mb-2 text-xs">Se aplica en la prenómina del periodo de hoy (el día en que se crea).</p>
        </ConditionalRender>
        <ConditionalRender cond={sanctionType === "days"}>
          <div className="grid gap-x-6 md:grid-cols-2">
            <FieldDays<CertificateSchemaInput>
              name="sanction.days"
              label="Días de suspensión *"
              info={SUSPENSION_DAYS_INFO}
              hint="De 1 a 30 días"
              min={today}
              max={30}
            />
            <FieldBoolean<CertificateSchemaInput> name="sanction.paid" label="Con goce de sueldo" variant="toggle" />
          </div>
        </ConditionalRender>

        <FieldTextarea<CertificateSchemaInput> name="notes" label="Observaciones" maxLength={1000} rows={2} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Crear constancia</button>
      </FormLayout>
    </FormDialog>
  );
}
