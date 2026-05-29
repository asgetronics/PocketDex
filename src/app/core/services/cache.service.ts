import { Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';

const CACHE_KEY_PREFIX = 'pokedex-cache:';

interface CacheEntry<T> {
  value: T;
  storedAt: number;
}

/**
 * Caché simple sobre sessionStorage. Sin TTL (limpieza manual desde /settings).
 * Las claves se prefijan para no colisionar con otros usos del storage.
 */
@Injectable({ providedIn: 'root' })
export class CacheService {
  get<T>(key: string): T | null {
    const storageKey = this.toStorageKey(key);
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CacheEntry<T>;
      return parsed.value;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    const storageKey = this.toStorageKey(key);
    const entry: CacheEntry<T> = { value, storedAt: Date.now() };
    const serialized = JSON.stringify(entry);
    try {
      sessionStorage.setItem(storageKey, serialized);
    } catch (err) {
      // QuotaExceededError u otros: vacía la caché y reintenta una vez.
      if (this.isQuotaError(err)) {
        this.clearAll();
        try {
          sessionStorage.setItem(storageKey, serialized);
        } catch {
          /* desistimos: no romper el flujo del caller */
        }
      }
    }
  }

  delete(key: string): void {
    try {
      sessionStorage.removeItem(this.toStorageKey(key));
    } catch {
      /* ignore */
    }
  }

  clearAll(): void {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(CACHE_KEY_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach(k => sessionStorage.removeItem(k));
    } catch {
      /* ignore */
    }
  }

  /**
   * Si hay valor en caché, lo emite inmediatamente. Si no, ejecuta la factoría
   * (típicamente un http.get) y guarda el resultado al recibirlo.
   */
  wrap<T>(key: string, factory: () => Observable<T>): Observable<T> {
    const cached = this.get<T>(key);
    if (cached !== null) return of(cached);
    return factory().pipe(tap(value => this.set(key, value)));
  }

  size(): number {
    let count = 0;
    try {
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(CACHE_KEY_PREFIX)) count++;
      }
    } catch {
      /* ignore */
    }
    return count;
  }

  private toStorageKey(key: string): string {
    return `${CACHE_KEY_PREFIX}${key}`;
  }

  private isQuotaError(err: unknown): boolean {
    if (!err) return false;
    const e = err as { name?: string; code?: number };
    return e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014;
  }
}
