import type { AiStreamEvent } from "./interface";

const EVENTS = ["text", "tool", "done", "error"];

/** Un bloque del stream (lo que va entre dos líneas en blanco). null = señal de conexión o algo que no se conoce. */
function parseBlock(block: string): AiStreamEvent | null {
  let event = "";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    // ":" al inicio: solo mantiene viva la conexión
    if (line.startsWith(":")) continue;
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!EVENTS.includes(event) || !data.length) return null;
  try {
    return { event, data: JSON.parse(data.join("\n")) } as AiStreamEvent;
  } catch {
    return null;
  }
}

/** Lee la respuesta en vivo. Un evento, o una letra con acento, puede llegar partido en dos lecturas. */
export async function* readAiStream(body: ReadableStream<Uint8Array>): AsyncGenerator<AiStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      // Un \r al final puede ser la mitad de un \r\n: se queda para la siguiente lectura
      const held = !done && buffer.endsWith("\r") ? "\r" : "";
      const blocks = (held ? buffer.slice(0, -1) : buffer).replace(/\r\n?/g, "\n").split("\n\n");
      // Al terminar, un bloque sin su línea en blanco está incompleto: se descarta
      buffer = (blocks.pop() ?? "") + held;
      for (const block of blocks) {
        const event = parseBlock(block);
        if (event) yield event;
      }
      if (done) return;
    }
  } finally {
    // Si quien lee ya no quiere más, se cierra la conexión
    reader.cancel().catch(() => {});
  }
}
