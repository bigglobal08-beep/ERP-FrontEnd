// "Quizá en otro momento" del aviso de contraseña temporal: solo vale en esta sesión del navegador

// sessionStorage ya es por subdominio (empresa); el id evita que aplique a otro usuario en la misma pestaña
const postponeKey = (userId: string) => `erp_temp_password_postponed:${userId}`;

export const wasTemporaryPasswordPostponed = (userId: string) => {
  try {
    return sessionStorage.getItem(postponeKey(userId)) === "1";
  } catch {
    // Navegador sin sessionStorage (modo privado estricto): se vuelve a mostrar
    return false;
  }
};

export const postponeTemporaryPassword = (userId: string) => {
  try {
    sessionStorage.setItem(postponeKey(userId), "1");
  } catch {
    // Si no se puede guardar, solo se vuelve a mostrar en el siguiente login
  }
};
