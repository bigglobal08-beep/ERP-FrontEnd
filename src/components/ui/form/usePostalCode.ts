"use client";

import { useEffect, useRef, useState } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { findSatPostalCode } from "@/app/actions/sat-actions";
import { isMexico } from "@/lib/mexStates";
import type { ISatPostalCode } from "@/lib/sat/interface";
import { useFieldRestriction } from "./fieldAccess";
import { useFormEditing } from "./formEditing";
import { sameText } from "./useCombobox";

type Lookup = { status: "found"; data: ISatPostalCode } | { status: "notFound" } | { status: "error" };

// CP ya consultados con éxito. Es el catálogo público del SAT, igual para todas las empresas: no lleva datos de ninguna
const found = new Map<string, Lookup>();

async function lookUp(zipCode: string): Promise<Lookup> {
  const saved = found.get(zipCode);
  if (saved) return saved;
  try {
    const res = await findSatPostalCode(zipCode);
    if (!res.success || !res.data) return { status: res.status === 404 ? "notFound" : "error" };
    const result: Lookup = { status: "found", data: res.data };
    found.set(zipCode, result);
    return result;
  } catch {
    // Sin conexión: la server action no llegó a responder
    return { status: "error" };
  }
}

const NO_NEIGHBORHOODS: string[] = [];

/**
 * Llena un domicilio de México con su código postal. `name` es el objeto en el formulario ("address",
 * "deliveryAddresses.0.address"...). Solo llena cuando el usuario cambia el CP; con uno ya guardado (o puesto desde
 * código) nada más trae la lista de colonias. Si no hay datos o falla, todo se captura a mano.
 */
export default function usePostalCode(name: string) {
  const { getValues, setValue, clearErrors } = useFormContext();
  const { isSubmitting } = useFormState();
  const { editing } = useFormEditing();
  const restriction = useFieldRestriction(name);
  const [zipCode, country] = useWatch({ name: [`${name}.zipCode`, `${name}.country`] }) as (string | null | undefined)[];

  const [result, setResult] = useState<{ zipCode: string; lookup: Lookup } | null>(null);
  // CP que escribió el usuario y falta llenar
  const toFill = useRef<string | null>(null);
  // Municipio que puso el autollenado (lo escrito a mano no se borra)
  const filledCity = useRef<string | null>(null);
  // Colonias del último CP encontrado: una de ellas ya no aplica al cambiar de CP
  const previousNeighborhoods = useRef<string[]>(NO_NEIGHBORHOODS);
  const submitting = useRef(false);
  useEffect(() => {
    submitting.current = isSubmitting;
  }, [isSubmitting]);

  const query = editing && !restriction && isMexico(country) && /^\d{5}$/.test(zipCode ?? "") ? (zipCode ?? null) : null;

  useEffect(() => {
    // Al cancelar o guardar, los valores ya no son "del autollenado"
    if (!editing) filledCity.current = null;
  }, [editing]);

  useEffect(() => {
    if (!query) return;
    let cancelled = false;

    const fill = ({ state, city, neighborhoods }: ISatPostalCode) => {
      const write = (key: string, value: string) => {
        const path = `${name}.${key}`;
        if (getValues(path) !== value) setValue(path, value, { shouldDirty: true });
        clearErrors(path);
      };

      write("state", state);

      if (city) {
        write("city", city);
        filledCity.current = city;
      } else if (filledCity.current !== null) {
        if (getValues(`${name}.city`) === filledCity.current) write("city", "");
        filledCity.current = null;
      }

      const current: string = getValues(`${name}.neighborhood`) ?? "";
      const match = current ? neighborhoods.find((item) => sameText(item, current)) : undefined;
      if (match) write("neighborhood", match);
      else if (!current || previousNeighborhoods.current.some((item) => sameText(item, current))) {
        // Vacía o del CP anterior: la única que hay, o se deja vacía para elegirla
        if (neighborhoods.length === 1) write("neighborhood", neighborhoods[0]);
        else if (current) write("neighborhood", "");
      }
    };

    void lookUp(query).then((lookup) => {
      // Ya cambió el CP o el país, se canceló la edición o se cerró el domicilio
      if (cancelled) {
        // El usuario ya escribió otro CP: estas son las colonias del anterior, para saber si la actual aún aplica
        if (toFill.current && lookup.status === "found") previousNeighborhoods.current = lookup.data.neighborhoods;
        return;
      }
      if (lookup.status === "found") {
        // Mientras se guarda no se llena: quedaría en pantalla algo que no se mandó
        if (toFill.current === query && !submitting.current) fill(lookup.data);
        previousNeighborhoods.current = lookup.data.neighborhoods;
      }
      toFill.current = null;
      setResult({ zipCode: query, lookup });
    });

    return () => {
      cancelled = true;
      // Solo el de esta consulta: el usuario pudo haber escrito ya el siguiente
      if (toFill.current === query) toFill.current = null;
      setResult(null);
    };
  }, [query, name, getValues, setValue, clearErrors]);

  const lookup = query && result?.zipCode === query ? result.lookup : null;
  const neighborhoods = lookup?.status === "found" ? lookup.data.neighborhoods : NO_NEIGHBORHOODS;

  let hint: string | undefined;
  if (query) {
    if (!lookup) hint = "Buscando código postal…";
    else if (lookup.status === "notFound") hint = "No encontramos este código postal. Captura el domicilio a mano.";
    else if (lookup.status === "error") hint = "No se pudo consultar el código postal. Captura el domicilio a mano.";
    else if (!neighborhoods.length) hint = "Escribe la colonia: el catálogo no la trae para este código postal.";
  }

  return {
    neighborhoods,
    hint,
    // Para la prop onChange del FieldText del CP: solo se dispara cuando lo cambia el usuario
    onZipCodeChange: (value: string) => {
      toFill.current = isMexico(getValues(`${name}.country`)) ? value : null;
    },
  };
}
