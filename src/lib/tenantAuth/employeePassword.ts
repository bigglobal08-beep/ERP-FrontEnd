// "Ahora no" de la recomendación de crear contraseña (empleado que entra con su NIP): solo vale en esta sesión
// del navegador. Al volver a iniciar sesión se borra y la recomendación sale de nuevo

// sessionStorage ya es por subdominio (empresa); el id evita que aplique a otro empleado en la misma pestaña
const dismissKey = (employeeId: string) => `erp_employee_password_dismissed:${employeeId}`;
const PREFIX = "erp_employee_password_dismissed:";

export const wasEmployeePasswordDismissed = (employeeId: string) => {
  try {
    return sessionStorage.getItem(dismissKey(employeeId)) === "1";
  } catch {
    // Navegador sin sessionStorage (modo privado estricto): se vuelve a mostrar
    return false;
  }
};

export const dismissEmployeePassword = (employeeId: string) => {
  try {
    sessionStorage.setItem(dismissKey(employeeId), "1");
  } catch {
    // Si no se puede guardar, solo se vuelve a mostrar al recargar
  }
};

/** Inicio de sesión nuevo: la recomendación vuelve a salir. */
export const resetEmployeePasswordDismissals = () => {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
  } catch {
    // Sin sessionStorage no hay nada que borrar
  }
};
