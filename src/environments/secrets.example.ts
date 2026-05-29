/**
 * Copia este fichero a `secrets.ts` (que NO se commitea) y rellena los valores que necesites.
 *
 * Estos valores actúan como defaults: cualquier override guardado desde la pantalla de
 * configuración (/settings) tiene prioridad sobre ellos en runtime.
 */
export const secrets = {
  /**
   * Bearer token opcional para el endpoint de reconocimiento (Pollinations / OpenAI / etc.).
   * Pollinations funciona sin token con un rate limit más restrictivo (~1 req / 15 s anónimo).
   * Si usas OpenAI, GroqCloud o cualquier endpoint compatible, pon aquí la API key.
   */
  recognitionApiKey: ''
};
