import { Injectable, signal, computed } from '@angular/core';
import { environment } from '../../../environments/environment';
import { secrets } from '../../../environments/secrets';
import { AppConfig, AppConfigOverrides } from '../models';

const OVERRIDES_STORAGE_KEY = 'pokedex-config-overrides';

@Injectable({ providedIn: 'root' })
export class ConfigService {
  private readonly defaults: AppConfig = Object.freeze({
    pokeApiBaseUrl: environment.pokeApiBaseUrl,
    recognition: Object.freeze({
      baseUrl: environment.recognition.baseUrl,
      model: environment.recognition.model,
      systemPrompt: environment.prompts.recognition,
      apiKey: secrets.recognitionApiKey ?? ''
    }),
    model3dUrlPattern: environment.model3dUrlPattern,
    model3dShinyUrlPattern: environment.model3dShinyUrlPattern
  }) as AppConfig;

  private readonly overridesSignal = signal<AppConfigOverrides>(this.readOverrides());

  readonly current = computed<AppConfig>(() => this.merge(this.defaults, this.overridesSignal()));

  /** Snapshot síncrono de la configuración efectiva, para services no reactivos. */
  get(): AppConfig {
    return this.current();
  }

  getDefaults(): AppConfig {
    return this.defaults;
  }

  getOverrides(): AppConfigOverrides {
    return this.overridesSignal();
  }

  updateOverrides(partial: AppConfigOverrides): void {
    const next = this.cleanOverrides(this.mergeOverrides(this.overridesSignal(), partial));
    this.persistOverrides(next);
    this.overridesSignal.set(next);
  }

  resetOverrides(): void {
    try {
      localStorage.removeItem(OVERRIDES_STORAGE_KEY);
    } catch {
      /* ignore: storage may be unavailable */
    }
    this.overridesSignal.set({});
  }

  private readOverrides(): AppConfigOverrides {
    try {
      const raw = localStorage.getItem(OVERRIDES_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed as AppConfigOverrides : {};
    } catch {
      return {};
    }
  }

  private persistOverrides(overrides: AppConfigOverrides): void {
    try {
      if (this.isEmpty(overrides)) {
        localStorage.removeItem(OVERRIDES_STORAGE_KEY);
      } else {
        localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
      }
    } catch {
      /* ignore: storage may be unavailable */
    }
  }

  private merge(defaults: AppConfig, overrides: AppConfigOverrides): AppConfig {
    return {
      pokeApiBaseUrl: this.pick(overrides.pokeApiBaseUrl, defaults.pokeApiBaseUrl),
      recognition: {
        baseUrl: this.pick(overrides.recognition?.baseUrl, defaults.recognition.baseUrl),
        model: this.pick(overrides.recognition?.model, defaults.recognition.model),
        // El system prompt de reconocimiento ya no es configurable: se mantiene solo internamente
        // (default de environment.ts), ya que solo afecta al reconocimiento por imagen.
        systemPrompt: defaults.recognition.systemPrompt,
        apiKey: this.pick(overrides.recognition?.apiKey, defaults.recognition.apiKey)
      },
      model3dUrlPattern: this.pick(overrides.model3dUrlPattern, defaults.model3dUrlPattern),
      model3dShinyUrlPattern: this.pick(overrides.model3dShinyUrlPattern, defaults.model3dShinyUrlPattern)
    };
  }

  private mergeOverrides(current: AppConfigOverrides, partial: AppConfigOverrides): AppConfigOverrides {
    return {
      ...current,
      ...partial,
      recognition: {
        ...(current.recognition ?? {}),
        ...(partial.recognition ?? {})
      }
    };
  }

  /** Quita campos vacíos (undefined, '') para que se restablezca el valor por defecto. */
  private cleanOverrides(overrides: AppConfigOverrides): AppConfigOverrides {
    const out: AppConfigOverrides = {};

    if (this.hasValue(overrides.pokeApiBaseUrl)) out.pokeApiBaseUrl = overrides.pokeApiBaseUrl;
    if (this.hasValue(overrides.model3dUrlPattern)) out.model3dUrlPattern = overrides.model3dUrlPattern;
    if (this.hasValue(overrides.model3dShinyUrlPattern)) out.model3dShinyUrlPattern = overrides.model3dShinyUrlPattern;

    const r = overrides.recognition ?? {};
    const recognition: Partial<NonNullable<AppConfigOverrides['recognition']>> = {};
    if (this.hasValue(r.baseUrl)) recognition.baseUrl = r.baseUrl;
    if (this.hasValue(r.model)) recognition.model = r.model;
    if (this.hasValue(r.apiKey)) recognition.apiKey = r.apiKey;
    if (Object.keys(recognition).length > 0) out.recognition = recognition;

    return out;
  }

  private isEmpty(o: AppConfigOverrides): boolean {
    return Object.keys(o).length === 0;
  }

  private hasValue(v: string | undefined | null): v is string {
    return typeof v === 'string' && v.trim().length > 0;
  }

  private pick<T>(override: T | undefined, fallback: T): T {
    return (override !== undefined && override !== null && override !== '') ? override : fallback;
  }
}
