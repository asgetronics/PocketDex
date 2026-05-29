import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { GenderRatio } from '../../../core/models';

@Component({
  selector: 'app-species-info',
  imports: [TranslatePipe],
  templateUrl: './species-info.component.html',
  styleUrl: './species-info.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SpeciesInfoComponent {
  gender = input<GenderRatio | undefined>(undefined);
  catchRate = input<number | undefined>(undefined);
  baseExperience = input<number | undefined>(undefined);

  protected readonly catchPercent = computed<number>(() => {
    const rate = this.catchRate();
    if (rate === undefined) return 0;
    return Math.round((rate / 255) * 100);
  });

  protected readonly hasGender = computed<boolean>(() => {
    const g = this.gender();
    return !!g && !g.isGenderless;
  });
}
