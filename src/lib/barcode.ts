/**
 * Códigos de barras como lista de anchos (barra, espacio, barra...) en módulos, sin zona de silencio. Copia de
 * src/lib/barcode.ts del back, que es el que dibuja el PDF: un cambio aquí va también allá.
 */
const PATTERNS =
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(
    " ",
  );
const START_B = 104;
const START_C = 105;
const TO_C = 99;
const TO_B = 100;
const STOP = 106;

const widths = (pattern: string) => [...pattern].map(Number);

/** Code 128: letras, números y signos comunes; los números seguidos van de dos en dos y ocupan la mitad. null = no se puede. */
function code128(text: string): number[] | null {
  if (!text || [...text].some((char) => char < " " || char > "~")) return null;
  const codes: number[] = [];
  let numeric = false;
  for (let at = 0; at < text.length;) {
    const digits = /^\d*/.exec(text.slice(at))![0].length;
    const worth = at === 0 || at + digits === text.length ? 4 : 6;
    if (!numeric && (digits >= worth || (digits === text.length && digits >= 2 && digits % 2 === 0))) {
      // Con una cantidad impar de dígitos, el primero se queda en letras
      if (digits % 2) {
        if (!codes.length) codes.push(START_B);
        codes.push(text.charCodeAt(at) - 32);
        at += 1;
      }
      codes.push(codes.length ? TO_C : START_C);
      numeric = true;
    } else if (numeric && digits < 2) {
      codes.push(TO_B);
      numeric = false;
    } else if (!codes.length) codes.push(START_B);
    if (numeric) {
      codes.push(Number(text.slice(at, at + 2)));
      at += 2;
    } else {
      codes.push(text.charCodeAt(at) - 32);
      at += 1;
    }
  }
  const check = codes.reduce((sum, code, index) => sum + code * Math.max(index, 1), 0) % 103;
  return [...codes, check, STOP].flatMap((code) => widths(PATTERNS[code]));
}

const EAN_LEFT = ["3211", "2221", "2122", "1411", "1132", "1231", "1114", "1312", "1213", "3112"];
const EAN_PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

/** EAN-13 con su dígito verificador correcto (el código comercial de un producto). */
export function isEan13(text: string): boolean {
  if (!/^\d{13}$/.test(text)) return false;
  const sum = [...text.slice(0, 12)].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(text[12]);
}

function ean13(text: string): number[] {
  const parity = EAN_PARITY[Number(text[0])];
  const left = [...text.slice(1, 7)].flatMap((digit, index) => {
    const pattern = widths(EAN_LEFT[Number(digit)]);
    return parity[index] === "G" ? pattern.reverse() : pattern;
  });
  const right = [...text.slice(7)].flatMap((digit) => widths(EAN_LEFT[Number(digit)]));
  return [1, 1, 1, ...left, 1, 1, 1, 1, 1, ...right, 1, 1, 1];
}

/** Zona de silencio a cada lado, en módulos: sin ella el lector no encuentra dónde empieza. */
export const QUIET_ZONE = 10;

/** Barras de un texto: EAN-13 si es un código comercial válido; si no, Code 128. null = trae letras que no se pueden (ñ, acentos). */
export const encodeBarcode = (text: string): number[] | null => (isEan13(text) ? ean13(text) : code128(text));
export const barcodeModules = (bars: number[]): number => bars.reduce((sum, width) => sum + width, 0) + QUIET_ZONE * 2;
