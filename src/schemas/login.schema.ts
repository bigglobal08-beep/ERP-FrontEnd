import { z } from "zod";

export const loginSchema = z.object({
  login: z
    .email("Ingresa un correo válido")
    .min(1, "El campo correo es requerido"),
  password: z.string().min(1, "El campo contraseña es requrido"),
});

export type LoginSchemaType = z.infer<typeof loginSchema>;

export const defaultLoginSchema: LoginSchemaType = {
  login: "",
  password: "",
};

// Login de empresa: una sola caja para el correo (usuario del ERP) o el número de empleado (de 1 a 9 dígitos)
export const tenantLoginSchema = z.object({
  login: z
    .string()
    .trim()
    .refine(
      (value) => /^\d{1,9}$/.test(value) || z.email().safeParse(value).success,
      "Escribe tu correo o tu número de empleado",
    ),
  password: z.string().min(1, "Escribe tu contraseña o NIP"),
});
