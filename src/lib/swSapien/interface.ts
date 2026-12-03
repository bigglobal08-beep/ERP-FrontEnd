// Configuración de SW sapien (PAC) con la que GI Administración timbra las facturas de sus servicios.
// Propuesta para el back: todavía no existe la ruta. Los secretos nunca regresan al front, solo si ya están guardados.

export type SwEnvironment = "test" | "production";

export const SW_ENVIRONMENTS: { value: SwEnvironment; label: string; url: string }[] = [
  { value: "test", label: "Pruebas", url: "https://services.test.sw.com.mx" },
  { value: "production", label: "Producción", url: "https://services.sw.com.mx" },
];

export const swEnvironmentUrl = (environment: SwEnvironment) =>
  SW_ENVIRONMENTS.find((env) => env.value === environment)?.url ?? "";

export interface ISwSapienSettings {
  environment: SwEnvironment;
  user: string;
  // true si ya hay contraseña guardada; la contraseña nunca viaja al front
  hasPassword: boolean;
  issuer: {
    rfc: string;
    businessName: string;
    taxRegime: string;
    // Código postal del lugar de expedición
    zipCode: string;
    series: string;
    nextFolio: number;
  };
  csd: {
    // Datos del certificado guardado; null si todavía no se sube
    certificateNumber: string | null;
    validUntil: string | null;
    hasKeyPassword: boolean;
  };
  sendEmailToCustomer: boolean;
  updatedAt: string | null;
}
