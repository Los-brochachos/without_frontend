/** Tras un despliegue, una pestaña abierta pide archivos que ya no existen. Mensajes de Chrome/Edge, Firefox y Safari. */
const ARCHIVO_INEXISTENTE = /dynamically imported module|importing a module script failed|error loading dynamically|failed to load module script|chunkloaderror/i;
const CLAVE = 'without-recarga-version';
/** Si vuelve a fallar dentro de este tiempo no se recarga otra vez (p. ej. sin conexión): evita un bucle. */
export const ESPERA_RECARGA_MS = 30_000;

export function esArchivoInexistente(error: unknown): boolean {
  return ARCHIVO_INEXISTENTE.test(error instanceof Error ? error.message : String(error ?? ''));
}

/** Abre la versión nueva en la dirección pedida. Devuelve true si va a recargar. */
export function recargarSiVersionVieja(error: unknown, url = location.href, ir: (u: string) => void = u => location.assign(u), ahora = Date.now()): boolean {
  if (!esArchivoInexistente(error)) return false;
  try {
    if (ahora - Number(sessionStorage.getItem(CLAVE) ?? 0) < ESPERA_RECARGA_MS) return false;
    sessionStorage.setItem(CLAVE, String(ahora));
  } catch { return false; } // Sin almacenamiento no se puede evitar el bucle: mejor no recargar.
  ir(url);
  return true;
}
