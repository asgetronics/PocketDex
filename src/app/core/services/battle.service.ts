import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, switchMap, of } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { BattleResult, PokemonDetail, PokemonListItem, PokemonType } from '../models';
import { PokemonService } from './pokemon.service';
import { TypeService } from './type.service';

const TYPE_ADVANTAGE_WEIGHT = 50;
const TIE_THRESHOLD = 5;

/**
 * Simulación de combate puramente en cliente. No requiere backend.
 *
 *   score = stats.total + TYPE_ADVANTAGE_WEIGHT * mejorMultiplicadorOfensivo
 *
 * El "mejor multiplicador ofensivo" de un Pokémon contra otro se calcula
 * eligiendo, entre sus tipos atacantes, el que más daño hace contra los
 * tipos defensores del rival (producto de efectividades).
 */
@Injectable({ providedIn: 'root' })
export class BattleService {
  private pokemonService = inject(PokemonService);
  private typeService = inject(TypeService);
  private translate = inject(TranslateService);

  simulate(pokemon1Id: number, pokemon2Id: number): Observable<BattleResult> {
    return forkJoin({
      p1: this.pokemonService.getById(pokemon1Id),
      p2: this.pokemonService.getById(pokemon2Id),
      // Aseguramos que la matriz de efectividades esté cargada antes de pedirla síncronamente.
      _eff: this.typeService.getEffectiveness()
    }).pipe(
      switchMap(({ p1, p2 }) => of(this.computeResult(p1, p2)))
    );
  }

  private computeResult(p1: PokemonDetail, p2: PokemonDetail): BattleResult {
    const adv1 = this.bestOffensiveMultiplier(p1.types, p2.types);
    const adv2 = this.bestOffensiveMultiplier(p2.types, p1.types);

    const score1 = p1.stats.total + TYPE_ADVANTAGE_WEIGHT * adv1;
    const score2 = p2.stats.total + TYPE_ADVANTAGE_WEIGHT * adv2;

    let winner = 0;
    if (Math.abs(score1 - score2) < TIE_THRESHOLD) winner = 0;
    else if (score1 > score2) winner = 1;
    else winner = 2;

    return {
      pokemon1: this.toListItem(p1),
      pokemon2: this.toListItem(p2),
      winner,
      pokemon1TotalStats: p1.stats.total,
      pokemon2TotalStats: p2.stats.total,
      pokemon1TypeAdvantage: adv1,
      pokemon2TypeAdvantage: adv2,
      pokemon1Score: Math.round(score1),
      pokemon2Score: Math.round(score2),
      explanation: this.buildExplanation(p1, p2, adv1, adv2, score1, score2, winner)
    };
  }

  private bestOffensiveMultiplier(attackerTypes: PokemonType[], defenderTypes: PokemonType[]): number {
    const defenderNames = defenderTypes.map(t => t.nameEn);
    let best = 0;
    for (const t of attackerTypes) {
      const mult = this.typeService.effectivenessMultiplier(t.nameEn, defenderNames);
      if (mult > best) best = mult;
    }
    // Si todos los tipos atacantes resultan inmunizados (mult=0), penalizamos suavemente con 0.5.
    return best === 0 ? 0.5 : best;
  }

  private toListItem(p: PokemonDetail): PokemonListItem {
    return {
      id: p.id,
      number: p.number,
      name: p.name,
      types: p.types,
      spriteUrl: p.spriteUrl,
      generation: p.generation,
      stats: p.stats
    };
  }

  private buildExplanation(
    p1: PokemonDetail, p2: PokemonDetail,
    adv1: number, adv2: number,
    score1: number, score2: number,
    winner: number
  ): string {
    const t = this.translate;
    const lines: string[] = [];
    lines.push(t.instant('battleExplain.statLine', {
      name: p1.name, stats: p1.stats.total, adv: adv1, score: Math.round(score1)
    }));
    lines.push(t.instant('battleExplain.statLine', {
      name: p2.name, stats: p2.stats.total, adv: adv2, score: Math.round(score2)
    }));
    if (winner === 0) {
      lines.push(t.instant('battleExplain.tie'));
    } else {
      const w = winner === 1 ? p1 : p2;
      const l = winner === 1 ? p2 : p1;
      const wAdv = winner === 1 ? adv1 : adv2;
      const reason = wAdv >= 2
        ? t.instant('battleExplain.reasonAdvantage', { adv: wAdv, loser: l.name })
        : wAdv >= 1
          ? t.instant('battleExplain.reasonStats')
          : t.instant('battleExplain.reasonBase');
      lines.push(t.instant('battleExplain.winnerLine', { name: w.name, reason }));
    }
    return lines.join(' ');
  }
}
