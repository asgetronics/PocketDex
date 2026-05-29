import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TableModule } from 'primeng/table';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MoveInfo } from '../../../core/models';
import { TypeBadgeComponent } from '../type-badge/type-badge.component';

@Component({
  selector: 'app-moves-table',
  imports: [TableModule, TypeBadgeComponent, TranslatePipe],
  templateUrl: './moves-table.component.html',
  styleUrl: './moves-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MovesTableComponent {
  moves = input.required<MoveInfo[]>();

  private translate = inject(TranslateService);

  protected damageClassLabel(damageClass: string): string {
    switch (damageClass) {
      case 'physical': return this.translate.instant('moves.damageClassPhysical');
      case 'special': return this.translate.instant('moves.damageClassSpecial');
      case 'status': return this.translate.instant('moves.damageClassStatus');
      default: return damageClass;
    }
  }
}
