import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { PokemonListItem } from '../models';
import { PokemonService } from './pokemon.service';
import { LlmService, ChatMessage } from './llm.service';
import { MAIN_TYPE_NAMES, GENERATION_RANGES } from './poke-api.helpers';
import { environment } from '../../../environments/environment';

export type StatKey = 'hp' | 'attack' | 'defense' | 'specialAttack' | 'specialDefense' | 'speed' | 'total';

const STAT_KEYS: StatKey[] = ['hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed', 'total'];
const OPS = ['>=', '<=', '>', '<'] as const;
type Op = typeof OPS[number];

export interface NlFilterSpec {
  type?: string;
  generation?: number;
  statFilters?: { stat: StatKey; op: Op; value: number }[];
  sortBy?: { stat: StatKey; order: 'asc' | 'desc' };
  limit?: number;
}

export interface NlSearchResult {
  items: PokemonListItem[];
  spec: NlFilterSpec;
  limitedToGen1: boolean;
}

const MAX_LIMIT = 50;

/**
 * Búsqueda en lenguaje natural: el LLM traduce una consulta libre a un filtro estructurado
 * (tipo + generación + criterios de stats), que se aplica reutilizando `PokemonService.listAll`
 * y filtrado/orden por stats en cliente. Soporta un solo tipo y una sola generación por consulta.
 */
@Injectable({ providedIn: 'root' })
export class NaturalSearchService {
  private pokemonService = inject(PokemonService);
  private llm = inject(LlmService);

  search(query: string): Observable<NlSearchResult> {
    return this.llm.chat(this.buildMessages(query), { json: true, temperature: 0 }).pipe(
      switchMap(raw => {
        const spec = this.parseSpec(raw);
        let limitedToGen1 = false;
        let generation = spec.generation;
        if (!spec.type && !generation) {
          generation = 1;
          limitedToGen1 = true;
        }
        return this.pokemonService.listAll(generation, spec.type).pipe(
          map(items => ({ items: this.applySpec(items, spec), spec, limitedToGen1 }))
        );
      })
    );
  }

  // ---- Prompt ----

  private buildMessages(query: string): ChatMessage[] {
    const system = environment.prompts.naturalSearch
      .replace('{types}', MAIN_TYPE_NAMES.join(', '))
      .replace('{stats}', STAT_KEYS.join(', '));
    return [
      { role: 'system', content: system },
      { role: 'user', content: query }
    ];
  }

  // ---- Parseo y validación ----

  private parseSpec(raw: string): NlFilterSpec {
    let obj: Record<string, unknown> = {};
    try {
      const json = this.extractJson(raw);
      obj = json ? JSON.parse(json) : {};
    } catch {
      obj = {};
    }

    const spec: NlFilterSpec = {};

    const type = String((obj as { type?: unknown }).type ?? '').trim().toLowerCase();
    if (MAIN_TYPE_NAMES.includes(type)) spec.type = type;

    const gen = Number((obj as { generation?: unknown }).generation);
    if (Number.isInteger(gen) && GENERATION_RANGES[gen]) spec.generation = gen;

    const rawFilters = (obj as { statFilters?: unknown }).statFilters;
    if (Array.isArray(rawFilters)) {
      const filters = rawFilters
        .map(f => this.parseFilter(f))
        .filter((f): f is NonNullable<typeof f> => f !== null);
      if (filters.length) spec.statFilters = filters;
    }

    const rawSort = (obj as { sortBy?: { stat?: unknown; order?: unknown } }).sortBy;
    if (rawSort && this.isStat(rawSort.stat)) {
      spec.sortBy = { stat: rawSort.stat, order: rawSort.order === 'asc' ? 'asc' : 'desc' };
    }

    const limit = Number((obj as { limit?: unknown }).limit);
    if (Number.isFinite(limit) && limit > 0) spec.limit = Math.min(Math.floor(limit), MAX_LIMIT);

    return spec;
  }

  private parseFilter(f: unknown): { stat: StatKey; op: Op; value: number } | null {
    if (!f || typeof f !== 'object') return null;
    const { stat, op, value } = f as { stat?: unknown; op?: unknown; value?: unknown };
    const v = Number(value);
    if (!this.isStat(stat) || !OPS.includes(op as Op) || !Number.isFinite(v)) return null;
    return { stat, op: op as Op, value: v };
  }

  private isStat(v: unknown): v is StatKey {
    return typeof v === 'string' && STAT_KEYS.includes(v as StatKey);
  }

  private extractJson(raw: string): string | null {
    const trimmed = (raw ?? '').trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
    const block = trimmed.match(/\{[\s\S]*\}/);
    return block ? block[0] : null;
  }

  // ---- Aplicación del filtro ----

  private applySpec(items: PokemonListItem[], spec: NlFilterSpec): PokemonListItem[] {
    let out = items;

    if (spec.statFilters?.length) {
      out = out.filter(p => spec.statFilters!.every(f => this.matches(p.stats[f.stat], f.op, f.value)));
    }

    if (spec.sortBy) {
      const { stat, order } = spec.sortBy;
      const dir = order === 'asc' ? 1 : -1;
      out = [...out].sort((a, b) => (a.stats[stat] - b.stats[stat]) * dir);
    }

    if (spec.limit) out = out.slice(0, spec.limit);

    return out;
  }

  private matches(actual: number, op: Op, value: number): boolean {
    switch (op) {
      case '>=': return actual >= value;
      case '<=': return actual <= value;
      case '>': return actual > value;
      case '<': return actual < value;
    }
  }
}
