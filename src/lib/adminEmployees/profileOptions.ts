// Sugerencias de la ficha del empleado. El back guarda texto libre: se elige de la lista o se escribe otro valor.

/** Nacionalidad. */
export const NATIONALITY_OPTIONS = [
  "Mexicana",
  "Argentina",
  "Brasileña",
  "Canadiense",
  "Chilena",
  "China",
  "Colombiana",
  "Cubana",
  "Ecuatoriana",
  "Española",
  "Estadounidense",
  "Guatemalteca",
  "Haitiana",
  "Hondureña",
  "Nicaragüense",
  "Peruana",
  "Salvadoreña",
  "Venezolana",
].map((name) => ({ value: name, label: name }));

/** Formación académica, de menor a mayor. */
export const EDUCATION_OPTIONS = [
  "Sin estudios",
  "Primaria",
  "Secundaria",
  "Preparatoria o bachillerato",
  "Carrera técnica",
  "Técnico superior universitario",
  "Licenciatura",
  "Ingeniería",
  "Especialidad",
  "Maestría",
  "Doctorado",
].map((name) => ({ value: name, label: name }));

/** Parentesco del contacto de emergencia. */
export const KINSHIP_OPTIONS = [
  "Madre",
  "Padre",
  "Cónyuge",
  "Pareja",
  "Hijo",
  "Hija",
  "Hermano",
  "Hermana",
  "Abuelo",
  "Abuela",
  "Tío",
  "Tía",
  "Primo",
  "Prima",
  "Amistad",
].map((name) => ({ value: name, label: name }));
