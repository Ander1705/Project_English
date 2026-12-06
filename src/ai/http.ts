import { ErrorIA } from './tipos';

const ESPERA_MAXIMA = 30_000;

// Manda un JSON y devuelve el estado y el cuerpo ya leído ({} si no era JSON). Si la red falla o
// se queda pegada más de 30 segundos, lanza ErrorIA('red') con lo que pasó en el detalle.
export async function postJson<T>(
  url: string,
  encabezados: Record<string, string>,
  cuerpo: unknown,
): Promise<{ estado: number; ok: boolean; cuerpo: T }> {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ESPERA_MAXIMA);
  try {
    const r = await fetch(url, {
      method: 'POST',
      signal: corte.signal,
      headers: { 'Content-Type': 'application/json', ...encabezados },
      body: JSON.stringify(cuerpo),
    });
    const leido = (await r.json().catch(() => ({}))) as T;
    return { estado: r.status, ok: r.ok, cuerpo: leido };
  } catch (e) {
    throw new ErrorIA(
      'red',
      corte.signal.aborted
        ? 'No respondió en 30 segundos'
        : e instanceof Error
          ? e.message
          : String(e),
    );
  } finally {
    clearTimeout(reloj);
  }
}
