import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';
import { TranslatePipe } from '@ngx-translate/core';
import { PokemonType, TypeEffectiveness } from '../../../core/models';
import { TypeService } from '../../../core/services/type.service';

interface EffectivenessEntry {
  type: PokemonType;
  multiplier: number;
}

interface EffectivenessGroups {
  immune: EffectivenessEntry[];      // x0
  veryResistant: EffectivenessEntry[]; // x0.25
  resistant: EffectivenessEntry[];     // x0.5
  weak: EffectivenessEntry[];          // x2
  veryWeak: EffectivenessEntry[];      // x4
}

const EMPTY_GROUPS: EffectivenessGroups = {
  immune: [],
  veryResistant: [],
  resistant: [],
  weak: [],
  veryWeak: []
};

@Component({
  selector: 'app-type-effectiveness-panel',
  imports: [Skeleton, TranslatePipe],
  templateUrl: './type-effectiveness-panel.component.html',
  styleUrl: './type-effectiveness-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TypeEffectivenessPanelComponent {
  private typeService = inject(TypeService);

  defendingTypes = input.required<PokemonType[]>();

  protected readonly loading = signal<boolean>(true);
  protected readonly error = signal<boolean>(false);
  private readonly effectivenessTable = signal<TypeEffectiveness[]>([]);
  private readonly allTypes = signal<PokemonType[]>([]);

  protected readonly groups = computed<EffectivenessGroups>(() => {
    const table = this.effectivenessTable();
    const types = this.allTypes();
    const defenders = this.defendingTypes();
    if (!table.length || !types.length || !defenders.length) return EMPTY_GROUPS;

    const defenderIds = new Set(defenders.map(t => t.id));
    const multiplierByAttacker = new Map<number, number>();

    for (const entry of table) {
      if (!defenderIds.has(entry.defendingTypeId)) continue;
      const current = multiplierByAttacker.get(entry.attackingTypeId) ?? 1;
      multiplierByAttacker.set(entry.attackingTypeId, current * entry.multiplier);
    }

    const result: EffectivenessGroups = { immune: [], veryResistant: [], resistant: [], weak: [], veryWeak: [] };
    for (const attacker of types) {
      const multiplier = multiplierByAttacker.get(attacker.id);
      if (multiplier === undefined || multiplier === 1) continue;
      const entry: EffectivenessEntry = { type: attacker, multiplier };
      if (multiplier === 0) result.immune.push(entry);
      else if (multiplier <= 0.25) result.veryResistant.push(entry);
      else if (multiplier < 1) result.resistant.push(entry);
      else if (multiplier >= 4) result.veryWeak.push(entry);
      else result.weak.push(entry);
    }
    return result;
  });

  protected readonly hasData = computed(() => {
    const g = this.groups();
    return g.immune.length + g.veryResistant.length + g.resistant.length + g.weak.length + g.veryWeak.length > 0;
  });

  constructor() {
    this.loadData();
  }

  private loadData(): void {
    this.loading.set(true);
    this.error.set(false);

    let effectivenessLoaded = false;
    let typesLoaded = false;
    const finishIfReady = () => {
      if (effectivenessLoaded && typesLoaded) this.loading.set(false);
    };

    this.typeService.getEffectiveness().subscribe({
      next: data => { this.effectivenessTable.set(data); effectivenessLoaded = true; finishIfReady(); },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
    this.typeService.getAll().subscribe({
      next: data => { this.allTypes.set(data); typesLoaded = true; finishIfReady(); },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }

  protected formatMultiplier(multiplier: number): string {
    if (multiplier === 0) return '×0';
    if (multiplier === 0.25) return '×¼';
    if (multiplier === 0.5) return '×½';
    if (multiplier === 2) return '×2';
    if (multiplier === 4) return '×4';
    return `×${multiplier}`;
  }
}
