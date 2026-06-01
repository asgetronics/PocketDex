import { HttpContextToken } from '@angular/common/http';

/**
 * Cuando es `true`, el `errorInterceptor` NO muestra un toast de error para esa
 * petición. Se usa en llamadas cuyo error ya gestiona el llamante (mensaje inline)
 * o que descartan el error a propósito, para evitar dobles avisos y falsos positivos.
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
