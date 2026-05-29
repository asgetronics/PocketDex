import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AbilityInfo } from '../../../core/models';

@Component({
  selector: 'app-ability-card',
  imports: [TranslatePipe],
  templateUrl: './ability-card.component.html',
  styleUrl: './ability-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AbilityCardComponent {
  ability = input.required<AbilityInfo>();
}
