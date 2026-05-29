import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfigService } from '../../core/services/config.service';
import { CacheService } from '../../core/services/cache.service';
import { AppConfig, AppConfigOverrides } from '../../core/models';

type SettingsTab = 'pokeapi' | 'recognition' | 'model3d' | 'cache';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsComponent {
  private config = inject(ConfigService);
  private cache = inject(CacheService);
  private fb = inject(FormBuilder);

  readonly defaults: AppConfig = this.config.getDefaults();
  readonly form: FormGroup;

  protected readonly showApiKey = signal<boolean>(false);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly cacheCount = signal<number>(this.cache.size());

  protected readonly activeTab = signal<SettingsTab>('pokeapi');
  protected readonly tabs: { key: SettingsTab; label: string }[] = [
    { key: 'pokeapi', label: 'PokéAPI' },
    { key: 'recognition', label: 'Reconocimiento' },
    { key: 'model3d', label: 'Modelos 3D' },
    { key: 'cache', label: 'Caché' }
  ];

  protected setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  constructor() {
    const overrides = this.config.getOverrides();
    this.form = this.fb.group({
      pokeApiBaseUrl: [overrides.pokeApiBaseUrl ?? ''],
      recognition: this.fb.group({
        baseUrl: [overrides.recognition?.baseUrl ?? ''],
        model: [overrides.recognition?.model ?? ''],
        apiKey: [overrides.recognition?.apiKey ?? ''],
        systemPrompt: [overrides.recognition?.systemPrompt ?? '']
      }),
      model3dUrlPattern: [overrides.model3dUrlPattern ?? ''],
      model3dShinyUrlPattern: [overrides.model3dShinyUrlPattern ?? '']
    });
  }

  protected save(): void {
    const v = this.form.value as AppConfigOverrides;
    this.config.updateOverrides(v);
    this.flash('Configuración guardada.');
  }

  protected resetToDefaults(): void {
    this.config.resetOverrides();
    this.form.reset({
      pokeApiBaseUrl: '',
      recognition: { baseUrl: '', model: '', apiKey: '', systemPrompt: '' },
      model3dUrlPattern: '',
      model3dShinyUrlPattern: ''
    });
    this.flash('Configuración restablecida a los valores por defecto.');
  }

  protected clearCache(): void {
    this.cache.clearAll();
    this.cacheCount.set(this.cache.size());
    this.flash('Caché de sessionStorage vaciada.');
  }

  protected toggleApiKeyVisibility(): void {
    this.showApiKey.update(v => !v);
  }

  private flash(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 3500);
  }
}
