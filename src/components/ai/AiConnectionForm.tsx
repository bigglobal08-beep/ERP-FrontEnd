"use client";

import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { checkAiKey, disconnectAi, saveAiSettings } from "@/app/actions/ai-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { AI_PROVIDERS, type AiProviderKey, type IAiModelOption, type IAiSettings } from "@/lib/ai/interface";
import { PROVIDER_CONSOLES, PROVIDER_LABELS } from "@/lib/ai/rules";
import { aiSettingsDefaults, aiSettingsSchema, EMPTY_PRICES, type AiSettingsFormValues, type AiSettingsValues } from "@/schemas/ai-settings.schema";

const PROVIDER_OPTIONS = AI_PROVIDERS.map((value) => ({ value, label: PROVIDER_LABELS[value] }));
const KEY_HELP =
  "Claude Pro, ChatGPT Plus y Gemini Advanced no incluyen API key: se contrata aparte en la consola del proveedor. Pon también allá un límite de gasto.";
const COPY_PRICES = "Cópialos de la página de precios de tu proveedor.";

export interface AiUserOption {
  id: string;
  name: string;
}

const isZero = (text: string) => text.trim() !== "" && Number(text) === 0;

/** Conexión de la IA de la empresa. La key guardada nunca llega aquí, y la que se escribe solo vive en este formulario. */
export default function AiConnectionForm({
  settings,
  users,
  usersError,
}: {
  settings: IAiSettings | null;
  /** A quién se le puede poner un tope propio (sin el dueño). */
  users: AiUserOption[];
  /** Por qué no se pudieron leer los usuarios. */
  usersError: string | null;
}) {
  const router = useRouter();
  const saved = settings?.provider ?? null;
  const methods = useZodForm(aiSettingsSchema(saved), { defaultValues: aiSettingsDefaults(settings) });
  const { control, setValue, getValues, clearErrors } = methods;
  const showError = useActionError(methods.setError);
  const { fields, append, remove } = useFieldArray({ control, name: "userLimits" });
  // null = todavía no se prueba la key: solo se conoce el modelo guardado
  const [models, setModels] = useState<IAiModelOption[] | null>(null);
  const [provider, apiKey, model, prices, userLimits] = useWatch({ control, name: ["provider", "apiKey", "model", "prices", "userLimits"] });

  const sameProvider = provider === saved;
  const modelOptions = (models ?? []).map(({ id, name }) => ({ value: id, label: name === id ? id : `${name} (${id})` }));
  // El guardado se ve sin tener que probar, y sigue ahí aunque el proveedor ya no lo ofrezca
  if (model && !modelOptions.some(({ value }) => value === model)) modelOptions.unshift({ value: model, label: model });
  const withoutPrices = models?.find(({ id }) => id === model)?.suggestedPrices === null;

  const setPrices = (next: typeof EMPTY_PRICES) => {
    setValue("prices", next, { shouldDirty: true });
    clearErrors("prices");
  };

  const changeProvider = (next: unknown) => {
    // Nada del proveedor anterior sirve en el nuevo. Al volver al conectado, regresa lo suyo
    const back = next === saved ? aiSettingsDefaults(settings) : null;
    setModels(null);
    setValue("apiKey", "", { shouldDirty: true });
    setValue("model", back?.model ?? null, { shouldDirty: true });
    setPrices(back?.prices ?? { ...EMPTY_PRICES });
    setValue("acceptNotice", false, { shouldDirty: true });
    clearErrors(["apiKey", "model", "acceptNotice"]);
  };

  const changeModel = (id: unknown) => {
    const suggested = models?.find((item) => item.id === id)?.suggestedPrices;
    setPrices(
      suggested
        ? { input: String(suggested.input), output: String(suggested.output), cachedInput: String(suggested.cachedInput) }
        : { ...EMPTY_PRICES },
    );
  };

  const check = async () => {
    const values = getValues();
    const res = await withLoading(checkAiKey(values.provider as AiProviderKey, values.apiKey.trim() || undefined), "Consultando los modelos…");
    if (!res.success || !res.data) return showError(res);
    setModels(res.data);
    await modalSuccess(`${res.message}. Elige el modelo que va a usar tu empresa.`);
  };

  const onSubmit = async (values: AiSettingsValues) => {
    // Con key, proveedor o modelo nuevos, el back hace una pregunta de prueba al proveedor
    const tests = !!values.apiKey || values.provider !== saved || values.model !== settings?.model;
    const question = tests
      ? "Se hará una pregunta mínima de prueba, que se cobra en la cuenta de tu empresa con el proveedor. Puede tardar hasta 30 segundos."
      : "Se guardan los cambios de la configuración.";
    if (!(await modalConfirm(question, { title: "¿Guardar la configuración de la IA?", confirmText: "Guardar" }))) return false;

    const { apiKey: key, ...rest } = values;
    const res = await withLoading(saveAiSettings({ ...rest, ...(key && { apiKey: key }) }), tests ? "Probando la conexión…" : "Guardando…");
    if (!res.success) {
      await showError(res);
      return false;
    }
    // La key ya se guardó en el back: no se queda en el formulario
    setValue("apiKey", "");
    setValue("acceptNotice", false);
    await modalSuccess(res.message);
    router.refresh();
  };

  const disconnect = async () => {
    const confirmed = await modalConfirm("Se borra la API key. Los chats y el consumo se conservan.", {
      title: "¿Desconectar la IA?",
      confirmText: "Desconectar",
      danger: true,
    });
    if (!confirmed) return;
    const res = await withLoading(disconnectAi(), "Desconectando…");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const providerConsole = PROVIDER_CONSOLES[provider as AiProviderKey];
  // Un tope guardado de alguien que ya no está en la lista se sigue viendo
  const userOptions = (current: string | null) => [
    ...users
      .filter(({ id }) => id === current || !userLimits.some((item) => item.userId === id))
      .map(({ id, name }) => ({ value: id, label: name })),
    ...(current && !users.some(({ id }) => id === current) ? [{ value: current, label: "Usuario que no está en la lista" }] : []),
  ];

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} className="flex max-w-4xl flex-col gap-6">
      <FieldBoolean<AiSettingsFormValues> name="enabled" label="Encendida" variant="toggle" hint="Apagada, nadie puede usar el chat. Los chats anteriores se pueden leer." />

      <FormGroup title="Proveedor" md={2}>
        <FieldSelect<AiSettingsFormValues> name="provider" label="IA que contrató tu empresa *" options={PROVIDER_OPTIONS} onChange={changeProvider} />
        <div>
          <FieldText<AiSettingsFormValues>
            name="apiKey"
            type="password"
            label={sameProvider ? "API key" : "API key *"}
            autoComplete="off"
            maxLength={500}
            placeholder={sameProvider ? `Termina en ${settings?.keyHint}` : undefined}
            hint={sameProvider ? `Termina en ${settings?.keyHint}. Déjala vacía para conservarla.` : undefined}
          />
          <button type="button" className="btn btn-sm mt-1" disabled={!apiKey.trim() && !sameProvider} onClick={check}>
            Probar y ver modelos
          </button>
        </div>
      </FormGroup>
      <div className="text-base-content/70 -mt-3 text-sm">
        <p>{KEY_HELP}</p>
        <a href={providerConsole.url} target="_blank" rel="noopener noreferrer" className="link link-primary mt-1 inline-flex items-center gap-1">
          {providerConsole.label} <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      <FormGroup title="Modelo y precios" description="Precios en USD por millón de tokens. Con ellos se calcula el consumo." md={3}>
        <div className="md:col-span-3">
          <FieldSelect<AiSettingsFormValues>
            name="model"
            label="Modelo *"
            options={modelOptions}
            disabled={!modelOptions.length}
            placeholder={modelOptions.length ? "Elige un modelo" : "Primero usa «Probar y ver modelos»"}
            onChange={changeModel}
          />
        </div>
        <FieldText<AiSettingsFormValues> name="prices.input" label="Precio de entrada *" inputMode="decimal" className="text-right" />
        <FieldText<AiSettingsFormValues> name="prices.output" label="Precio de salida *" inputMode="decimal" className="text-right" />
        <FieldText<AiSettingsFormValues> name="prices.cachedInput" label="Precio de entrada en caché *" inputMode="decimal" className="text-right" />
      </FormGroup>
      <ConditionalRender cond={withoutPrices}>
        <p className="text-base-content/70 -mt-3 text-sm">{COPY_PRICES}</p>
      </ConditionalRender>
      <ConditionalRender cond={isZero(prices.input) || isZero(prices.output)}>
        <p className="text-warning -mt-3 text-sm">Con un precio en 0 los topes no funcionan.</p>
      </ConditionalRender>

      <FormGroup title="Topes al mes" description="En USD. Es un estimado del ERP. El cobro real es el de tu proveedor." md={2}>
        <FieldText<AiSettingsFormValues>
          name="companyLimitUsd"
          label="Tope de la empresa *"
          inputMode="decimal"
          className="text-right"
          hint="Es el único tope del dueño."
        />
        <FieldText<AiSettingsFormValues>
          name="defaultUserLimitUsd"
          label="Tope por usuario"
          inputMode="decimal"
          className="text-right"
          hint="Vacío: solo el de la empresa."
        />
      </FormGroup>

      <FormGroup title="Excepciones por usuario" description="Un tope distinto para alguien. Con 0 no puede usarla.">
        <ul className="flex flex-col gap-2">
          {fields.map((field, index) => (
            <li key={field.id} className="border-base-300 rounded-box flex flex-wrap items-end gap-3 border px-3 py-2">
              <div className="min-w-48 flex-1">
                <FieldSelect<AiSettingsFormValues>
                  name={`userLimits.${index}.userId`}
                  label="Usuario *"
                  options={userOptions(userLimits[index]?.userId ?? null)}
                  placeholder="Elige un usuario"
                />
              </div>
              {/* Ancho fijo: el campo no tiene ancho propio dentro de un flex */}
              <div className="w-36 shrink-0">
                <FieldText<AiSettingsFormValues> name={`userLimits.${index}.limitUsd`} label="Tope en USD *" inputMode="decimal" className="text-right" />
              </div>
              <button type="button" aria-label="Quitar excepción" className="btn btn-ghost btn-square mb-1" onClick={() => remove(index)}>
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <ConditionalRender cond={!!usersError}>
          <p className="text-warning text-sm">No se pudo leer la lista de usuarios: {usersError}</p>
        </ConditionalRender>
        <ConditionalRender cond={!usersError && !users.length}>
          <p className="text-base-content/60 text-sm">Todavía no hay otros usuarios en la empresa.</p>
        </ConditionalRender>
        <div className="mt-2">
          <button
            type="button"
            className="btn btn-sm"
            disabled={fields.length >= users.length}
            onClick={() => append({ userId: null, limitUsd: "" })}
          >
            <Plus className="size-4" aria-hidden="true" /> Agregar excepción
          </button>
        </div>
      </FormGroup>

      <ConditionalRender cond={!sameProvider}>
        <div className="border-base-300 rounded-box border p-4">
          <FieldBoolean<AiSettingsFormValues>
            name="acceptNotice"
            label="Acepto el envío de datos al proveedor"
            hint="Lo que la IA consulte para responder (clientes, precios, ventas y existencias) se envía al proveedor elegido, según el contrato de mi empresa con él."
          />
        </div>
      </ConditionalRender>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <ConditionalRender cond={!!settings}>
          <button type="button" className="btn btn-error btn-outline btn-sm" disabled={methods.formState.isSubmitting} onClick={disconnect}>
            Desconectar
          </button>
        </ConditionalRender>
        <button type="submit" className="btn btn-neutral btn-sm min-w-28" disabled={methods.formState.isSubmitting}>
          Guardar
        </button>
      </div>
    </FormLayout>
  );
}
