import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { PokemonListItem } from '../models';
import { PokemonService } from './pokemon.service';
import { TypeService } from './type.service';
import { GENERATION_RANGES } from './poke-api.helpers';

export interface CounterCandidate {
  item: PokemonListItem;
  /** Cuánto pega el candidato a los objetivos (media de mejores multiplicadores; >1 mejor). */
  offensive: number;
  /** Cuánto le pegan los objetivos al candidato (media; <1 mejor). */
  defensive: number;
  score: number;
}

const OFFENSIVE_WEIGHT = 60;
const DEFENSIVE_WEIGHT = 60;

/**
 * Cálculo determinista de "mejores Pokémon contra X". Reutiliza la matriz de efectividades de
 * `TypeService` y los stats del listado. El LLM solo redacta el análisis a partir de este ranking.
 *
 *   score = stats.total + OFFENSIVE_WEIGHT*(ofensiva-1) - DEFENSIVE_WEIGHT*(defensiva-1)
 */
@Injectable({ providedIn: 'root' })
export class CounterService {
  private pokemonService = inject(PokemonService);
  private typeService = inject(TypeService);

  findCounters(targetIds: number[], candidateGeneration: number, topN = 12): Observable<CounterCandidate[]> {
    const range = GENERATION_RANGES[candidateGeneration];
    const poolSize = range ? range.end - range.start + 1 : 151;

    return forkJoin({
      targets: forkJoin(targetIds.map(id => this.pokemonService.getListItemById(id))),
      pool: this.pokemonService.getList(1, poolSize, candidateGeneration),
      // Aseguramos que la matriz de efectividades esté cargada antes de usarla síncronamente.
      _eff: this.typeService.getEffectiveness()
    }).pipe(
      map(({ targets, pool }) => {
        const targetIdSet = new Set(targets.map(t => t.id));
        const scored = pool.items
          .filter(c => !targetIdSet.has(c.id))
          .map(c => this.scoreCandidate(c, targets));
        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, topN);
      })
    );
  }

  private scoreCandidate(candidate: PokemonListItem, targets: PokemonListItem[]): CounterCandidate {
    const offensive = this.avg(targets.map(t =>
      this.bestMultiplier(candidate.types.map(x => x.nameEn), t.types.map(x => x.nameEn))
    ));
    const defensive = this.avg(targets.map(t =>
      this.bestMultiplier(t.types.map(x => x.nameEn), candidate.types.map(x => x.nameEn))
    ));
    const score = candidate.stats.total
      + OFFENSIVE_WEIGHT * (offensive - 1)
      - DEFENSIVE_WEIGHT * (defensive - 1);
    return { item: candidate, offensive, defensive, score };
  }

  private bestMultiplier(attackerTypes: string[], defenderTypes: string[]): number {
    let best = 0;
    for (const atk of attackerTypes) {
      const mult = this.typeService.effectivenessMultiplier(atk, defenderTypes);
      if (mult > best) best = mult;
    }
    // Inmunidad total penaliza suavemente (mismo criterio que BattleService).
    return best === 0 ? 0.5 : best;
  }

  private avg(values: number[]): number {
    if (values.length === 0) return 1;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }
}
