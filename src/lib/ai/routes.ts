/** Módulo contratable y sección de permisos (la misma clave en el back). */
export const AI_CHAT_MODULE = "ai-chat";

export const AI_CHAT_PATH = "/app/ai-chat";
export const AI_SETTINGS_PATH = "/app/settings/ai";

/** Respuesta en vivo: ruta propia que reenvía el stream del API con la sesión de la cookie. */
export const aiStreamPath = (conversationId: string) => `${AI_CHAT_PATH}/stream/${encodeURIComponent(conversationId)}`;
