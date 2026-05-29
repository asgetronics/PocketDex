import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SpriteVariants } from '../../../core/models';
import { ConfigService } from '../../../core/services/config.service';
import { Sprite3dViewerComponent } from '../sprite-3d-viewer/sprite-3d-viewer.component';

type VariantKey = 'officialArtwork' | 'animated' | 'home3D' | 'pixelGen5';

interface VariantOption {
  key: VariantKey;
  label: string;
  hint: string;
}

interface VariantDefinition {
  key: VariantKey;
  labelKey: string;
  hintKey: string;
}

const VARIANT_OPTIONS: VariantDefinition[] = [
  { key: 'officialArtwork', labelKey: 'spriteGallery.officialArtworkLabel', hintKey: 'spriteGallery.officialArtworkHint' },
  { key: 'animated', labelKey: 'spriteGallery.animatedLabel', hintKey: 'spriteGallery.animatedHint' },
  { key: 'home3D', labelKey: 'spriteGallery.home3DLabel', hintKey: 'spriteGallery.home3DHint' },
  { key: 'pixelGen5', labelKey: 'spriteGallery.pixelGen5Label', hintKey: 'spriteGallery.pixelGen5Hint' }
];

@Component({
  selector: 'app-sprite-gallery',
  imports: [Sprite3dViewerComponent, TranslatePipe],
  templateUrl: './sprite-gallery.component.html',
  styleUrl: './sprite-gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SpriteGalleryComponent {
  pokemonId = input<number | null>(null);
  variants = input.required<SpriteVariants | undefined>();
  fallbackSprite = input<string>('');
  fallbackShiny = input<string>('');
  alt = input<string>('Pokémon');

  private config = inject(ConfigService);
  private translate = inject(TranslateService);

  protected readonly showShiny = signal<boolean>(false);
  protected readonly activeVariant = signal<VariantKey>('officialArtwork');
  protected readonly model3dFailed = signal<boolean>(false);

  protected readonly availableVariants = computed<VariantOption[]>(() => {
    const v = this.variants();
    if (!v) return [];
    return VARIANT_OPTIONS
      .filter(opt => {
        const pair = v[opt.key];
        return !!(pair?.normal || pair?.shiny);
      })
      .map(opt => ({
        key: opt.key,
        label: this.translate.instant(opt.labelKey),
        hint: this.translate.instant(opt.hintKey)
      }));
  });

  protected readonly model3dUrl = computed<string | null>(() => {
    const id = this.pokemonId();
    if (!id) return null;
    const useShiny = this.showShiny();
    const cfg = this.config.current();
    const pattern = useShiny ? cfg.model3dShinyUrlPattern : cfg.model3dUrlPattern;
    if (!pattern) return null;
    return pattern.replace('{id}', String(id));
  });

  protected readonly use3dViewer = computed<boolean>(() =>
    this.activeVariant() === 'home3D'
    && !!this.model3dUrl()
    && !this.model3dFailed()
  );

  protected readonly currentImage = computed<string>(() => {
    const v = this.variants();
    const useShiny = this.showShiny();
    const fallback = useShiny ? this.fallbackShiny() : this.fallbackSprite();
    if (!v) return fallback;

    const pair = v[this.activeVariant()];
    if (!pair) return fallback;
    const url = useShiny ? (pair.shiny || pair.normal) : (pair.normal || pair.shiny);
    return url || fallback;
  });

  protected readonly canToggleShiny = computed<boolean>(() => {
    const v = this.variants();
    if (!v) return !!this.fallbackShiny();
    const pair = v[this.activeVariant()];
    return !!(pair?.shiny);
  });

  protected readonly hasGallery = computed<boolean>(() => this.availableVariants().length > 1);

  constructor() {
    // Reset 3D failure flag when the Pokémon changes (new id → new GLB URL).
    effect(() => {
      this.pokemonId();
      this.model3dFailed.set(false);
    });
  }

  protected setVariant(key: VariantKey): void {
    this.activeVariant.set(key);
    if (this.showShiny() && !this.canToggleShiny()) {
      this.showShiny.set(false);
    }
  }

  protected toggleShiny(): void {
    if (!this.canToggleShiny()) return;
    this.showShiny.update(v => !v);
  }

  protected onModel3dError(): void {
    this.model3dFailed.set(true);
  }
}
