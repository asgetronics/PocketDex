import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, output, input } from '@angular/core';

// Registers the <model-viewer> web component on first import of this file.
// Kept here (not in main.ts) so the ~2 MB bundle lives in the pokemon-detail
// lazy chunk and never penalises the initial app load.
import '@google/model-viewer';

@Component({
  selector: 'app-sprite-3d-viewer',
  imports: [],
  template: `
    <model-viewer
      [src]="modelUrl()"
      [alt]="alt()"
      auto-rotate
      auto-rotate-delay="0"
      rotation-per-second="20deg"
      camera-controls
      touch-action="pan-y"
      shadow-intensity="0.6"
      exposure="1"
      interaction-prompt="none"
      style="width: 100%; height: 100%; background-color: transparent;"
      (error)="onError()">
    </model-viewer>
  `,
  styles: [':host { display: block; width: 100%; height: 100%; }'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Sprite3dViewerComponent {
  modelUrl = input.required<string>();
  alt = input<string>('Modelo 3D');

  loadError = output<void>();

  protected onError(): void {
    this.loadError.emit();
  }
}
