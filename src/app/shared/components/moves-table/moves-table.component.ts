import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TableModule } from 'primeng/table';
import { MoveInfo } from '../../../core/models';
import { TypeBadgeComponent } from '../type-badge/type-badge.component';

@Component({
  selector: 'app-moves-table',
  imports: [TableModule, TypeBadgeComponent],
  templateUrl: './moves-table.component.html',
  styleUrl: './moves-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MovesTableComponent {
  moves = input.required<MoveInfo[]>();

  protected damageClassLabel(damageClass: string): string {
    switch (damageClass) {
      case 'physical': return 'Físico';
      case 'special': return 'Especial';
      case 'status': return 'Estado';
      default: return damageClass;
    }
  }
}
