import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PokemonType } from '../../../core/models';

@Component({
  selector: 'app-type-badge',
  imports: [TranslatePipe],
  templateUrl: './type-badge.component.html',
  styleUrl: './type-badge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TypeBadgeComponent {
  type = input.required<PokemonType>();
  selected = input<boolean>(false);
}
