import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type AppLang = 'es' | 'en';

const STORAGE_KEY = 'pokedex.lang';
const SUPPORTED: AppLang[] = ['es', 'en'];
const FALLBACK: AppLang = 'en';

/**
 * Gestiona el idioma de la aplicación: idiomas soportados (es/en), persistencia en
 * localStorage y detección del idioma del navegador. El fallback es inglés.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private translate = inject(TranslateService);

  /** Idioma activo, expuesto como signal para la UI (p. ej. el selector). */
  readonly current = signal<AppLang>(FALLBACK);
  readonly supported = SUPPORTED;

  /** Inicializa ngx-translate con el idioma persistido o el del navegador (sin recargar). */
  init(): void {
    this.translate.addLangs(SUPPORTED);
    const initial = this.resolveInitialLang();
    // IMPORTANTE: no fijar el fallback cuando coincide con el idioma inicial. Si `use(lang)` y
    // `setFallbackLang(lang)` cargan el MISMO idioma a la vez, comparten la petición interna de
    // ngx-translate y el idioma activo queda sin aplicar (se ven las claves). El idioma inicial
    // ya está completo, así que el fallback solo aporta valor cuando es distinto.
    if (initial !== FALLBACK) {
      this.translate.setFallbackLang(FALLBACK);
    }
    this.applyLang(initial);
  }

  /**
   * Cambia el idioma activo elegido por el usuario. Persiste la elección y recarga la app
   * para que TODO se regenere en el nuevo idioma, incluidos los textos que se componen desde
   * la API con `TranslateService.instant` (habilidades, descripciones, métodos de evolución…)
   * y que un componente ya hubiera renderizado. No hace falta invalidar la caché: solo guarda
   * respuestas raw de PokéAPI (con todos los idiomas), así que tras recargar todo se recompone
   * en el idioma activo sin volver a la red.
   */
  use(lang: AppLang): void {
    const safe = SUPPORTED.includes(lang) ? lang : FALLBACK;
    if (safe === this.current()) return; // ya está activo: no recargamos
    this.persist(safe);
    // Aplicamos también en runtime por si la recarga estuviera bloqueada.
    this.applyLang(safe);
    window.location.reload();
  }

  private applyLang(lang: AppLang): void {
    this.translate.use(lang);
    this.current.set(lang);
  }

  private persist(lang: AppLang): void {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // localStorage no disponible (modo privado, etc.): seguimos sin persistir.
    }
  }

  private resolveInitialLang(): AppLang {
    const stored = this.readStored();
    if (stored) return stored;

    const browser = this.translate.getBrowserLang();
    return browser && SUPPORTED.includes(browser as AppLang) ? (browser as AppLang) : FALLBACK;
  }

  private readStored(): AppLang | null {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value && SUPPORTED.includes(value as AppLang) ? (value as AppLang) : null;
    } catch {
      return null;
    }
  }
}
