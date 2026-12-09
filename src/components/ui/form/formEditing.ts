"use client";

import { createContext, useContext } from "react";

// Modo ver/editar de FormLayout (prop readMode). Fuera de un FormLayout con readMode siempre se edita
export type FormEditing = {
  // true mientras los campos están habilitados
  editing: boolean;
  // Ficha de página completa (FormLayout fullHeight): en md solo el cuerpo (FormFields) hace scroll
  fullHeight?: boolean;
};

export const FormEditingContext = createContext<FormEditing>({ editing: true });

export const useFormEditing = () => useContext(FormEditingContext);
