import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, of, shareReplay, tap, map } from 'rxjs';
import { PokemonType } from '../models';
import { TypeEffectiveness } from '../models/type.model';
import { ConfigService } from './config.service';
import { CacheService } from './cache.service';
import { MAIN_TYPE_NAMES, TYPE_IDS, buildPokemonType } from './poke-api.helpers';

interface RawTypeDamageRelations {
  no_damage_to: { name: string }[];
  half_damage_to: { name: string }[];
  double_damage_to: { name: string }[];
}

interface RawType {
  id: number;
  name: string;
  damage_relations: RawTypeDamageRelations;
}

/**
 * Tipos y efectividades contra PokéAPI directamente. Mantiene el patrón
 * de caché en signals + shareReplay(1) ya existente para evitar fetchs duplicados
 * dentro de una misma sesión de runtime; además persiste en sessionStorage vía CacheService.
 */
@Injectable({ providedIn: 'root' })
export class TypeService {
  private http = inject(HttpClient);
  private config = inject(ConfigService);
  private cache = inject(CacheService);

  private readonly typesCache = signal<PokemonType[] | null>(null);
  private readonly effectivenessCache = signal<TypeEffectiveness[] | null>(null);
  private typesRequest$: Observable<PokemonType[]> | null = null;
  private effectivenessRequest$: Observable<TypeEffectiveness[]> | null = null;

  private get baseUrl(): string {
    return this.config.get().pokeApiBaseUrl;
  }

  getAll(): Observable<PokemonType[]> {
    const cached = this.typesCache();
    if (cached) return of(cached);
    if (this.typesRequest$) return this.typesRequest$;

    const types: PokemonType[] = MAIN_TYPE_NAMES.map(name => buildPokemonType(name));
    this.typesCache.set(types);
    this.typesRequest$ = of(types).pipe(shareReplay(1));
    return this.typesRequest$;
  }

  getEffectiveness(): Observable<TypeEffectiveness[]> {
    const cached = this.effectivenessCache();
    if (cached) return of(cached);
    if (this.effectivenessRequest$) return this.effectivenessRequest$;

    this.effectivenessRequest$ = forkJoin(
      MAIN_TYPE_NAMES.map(name => this.fetchTypeRaw(name))
    ).pipe(
      map(rawTypes => this.composeMatrix(rawTypes)),
      tap(data => {
        this.effectivenessCache.set(data);
        this.effectivenessRequest$ = null;
      }),
      shareReplay(1)
    );
    return this.effectivenessRequest$;
  }

  /**
   * Helper síncrono para BattleService: dado un tipo atacante y los tipos defensores,
   * devuelve el multiplicador de daño (producto de efectividades). Requiere que
   * `getEffectiveness()` se haya resuelto previamente.
   */
  effectivenessMultiplier(attackingType: string, defendingTypes: string[]): number {
    const matrix = this.effectivenessCache();
    if (!matrix) return 1;
    let mult = 1;
    for (const def of defendingTypes) {
      const entry = matrix.find(e =>
        e.attackingTypeName === attackingType && e.defendingTypeName === def
      );
      if (entry) mult *= entry.multiplier;
    }
    return mult;
  }

  private fetchTypeRaw(name: string): Observable<RawType> {
    return this.cache.wrap(`type:${name}`,
      () => this.http.get<RawType>(`${this.baseUrl}/type/${name}`));
  }

  private composeMatrix(rawTypes: RawType[]): TypeEffectiveness[] {
    const out: TypeEffectiveness[] = [];
    for (const attacker of rawTypes) {
      const attackerName = attacker.name;
      const attackerId = TYPE_IDS[attackerName] ?? attacker.id;
      const dmg = attacker.damage_relations;
      const noDamage = new Set(dmg.no_damage_to.map(t => t.name));
      const halfDamage = new Set(dmg.half_damage_to.map(t => t.name));
      const doubleDamage = new Set(dmg.double_damage_to.map(t => t.name));
      for (const defender of MAIN_TYPE_NAMES) {
        let multiplier = 1;
        if (noDamage.has(defender)) multiplier = 0;
        else if (halfDamage.has(defender)) multiplier = 0.5;
        else if (doubleDamage.has(defender)) multiplier = 2;
        out.push({
          attackingTypeId: attackerId,
          attackingTypeName: attackerName,
          defendingTypeId: TYPE_IDS[defender] ?? 0,
          defendingTypeName: defender,
          multiplier
        });
      }
    }
    return out;
  }
}
