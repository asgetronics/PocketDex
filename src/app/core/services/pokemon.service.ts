import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_ERROR_TOAST } from '../interceptors/error-context';
import { TranslateService } from '@ngx-translate/core';
import { Observable, forkJoin, of, map, switchMap, catchError } from 'rxjs';
import {
  PokemonListResponse,
  PokemonListItem,
  PokemonDetail,
  PokemonType,
  PokemonStats,
  EvolutionChain,
  EvolutionNode,
  AbilityInfo,
  MoveInfo,
  GenderRatio,
  SpriteVariants
} from '../models';
import { ConfigService } from './config.service';
import { CacheService } from './cache.service';
import {
  GENERATION_RANGES,
  LAST_NATIONAL_DEX_ID,
  buildPokemonType,
  generationForId,
  extractIdFromUrl,
  officialArtworkUrl,
  defaultSpriteUrl,
  prettifyName,
  moveLearnMethodEs,
  evolutionTriggerEs
} from './poke-api.helpers';

// ---- PokéAPI raw response types (solo los campos que consumimos) ----

interface RawNameUrl { name: string; url: string; }

interface RawPokemon {
  id: number;
  name: string;
  height: number;
  weight: number;
  base_experience: number | null;
  types: { slot: number; type: RawNameUrl }[];
  stats: { base_stat: number; stat: RawNameUrl }[];
  abilities: { is_hidden: boolean; slot: number; ability: RawNameUrl }[];
  sprites: RawSprites;
  moves: RawMoveEntry[];
}

interface RawSprites {
  front_default: string | null;
  front_shiny: string | null;
  other?: {
    'official-artwork'?: { front_default: string | null; front_shiny: string | null };
    home?: { front_default: string | null; front_shiny: string | null };
    showdown?: { front_default: string | null; front_shiny: string | null };
  };
  versions?: {
    [genKey: string]: {
      [versionKey: string]: {
        front_default?: string | null;
        front_shiny?: string | null;
        animated?: { front_default: string | null; front_shiny: string | null };
      };
    };
  };
}

interface RawMoveEntry {
  move: RawNameUrl;
  version_group_details: {
    level_learned_at: number;
    move_learn_method: RawNameUrl;
    version_group: RawNameUrl;
  }[];
}

interface RawSpecies {
  id: number;
  name: string;
  capture_rate: number;
  gender_rate: number; // -1 genderless, 0 100% male, 8 100% female (paso 1/8)
  evolution_chain: { url: string };
  names: { language: RawNameUrl; name: string }[];
  flavor_text_entries: {
    flavor_text: string;
    language: RawNameUrl;
    version: RawNameUrl;
  }[];
  generation: RawNameUrl;
}

interface RawAbility {
  id: number;
  name: string;
  effect_entries: { effect: string; short_effect: string; language: RawNameUrl }[];
  flavor_text_entries: { flavor_text: string; language: RawNameUrl }[];
}

interface RawMove {
  id: number;
  name: string;
  power: number | null;
  accuracy: number | null;
  pp: number | null;
  damage_class: RawNameUrl;
  type: RawNameUrl;
}

interface RawEvolutionChain {
  chain: RawEvolutionNode;
}

interface RawEvolutionNode {
  species: RawNameUrl;
  evolves_to: RawEvolutionNode[];
  evolution_details: {
    trigger: RawNameUrl;
    item: RawNameUrl | null;
    min_level: number | null;
    min_happiness: number | null;
    time_of_day: string;
    held_item: RawNameUrl | null;
    known_move: RawNameUrl | null;
    location: RawNameUrl | null;
  }[];
}

interface RawTypeListItem { name: string; url: string; }

interface RawTypeDetail {
  pokemon: { pokemon: RawNameUrl }[];
}

@Injectable({ providedIn: 'root' })
export class PokemonService {
  private http = inject(HttpClient);
  private config = inject(ConfigService);
  private cache = inject(CacheService);
  private translate = inject(TranslateService);

  private get baseUrl(): string {
    return this.config.get().pokeApiBaseUrl;
  }

  // -------- Public API --------

  getList(
    page = 1,
    pageSize = 20,
    generation?: number,
    type?: string
  ): Observable<PokemonListResponse> {
    // El listado lo consumen home y battle, que ya muestran su propio error inline:
    // desactivamos el toast global para evitar dobles avisos.
    return this.getCandidateIds(generation, type, true).pipe(
      switchMap(ids => {
        const totalCount = ids.length;
        const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
        const start = (page - 1) * pageSize;
        const slice = ids.slice(start, start + pageSize);
        if (slice.length === 0) {
          return of<PokemonListResponse>({ items: [], totalCount, page, pageSize, totalPages });
        }
        return forkJoin(slice.map(id => this.fetchPokemonRaw(id, true))).pipe(
          map(raws => ({
            items: raws.map(raw => this.toListItem(raw)),
            totalCount,
            page,
            pageSize,
            totalPages
          }))
        );
      })
    );
  }

  /**
   * Devuelve todos los Pokémon que cumplen un filtro (tipo y/o generación) en una sola lista,
   * sin paginar. Usado por la búsqueda en lenguaje natural, que luego filtra/ordena por stats
   * en cliente. Los items ya incluyen `stats`.
   */
  listAll(generation?: number, type?: string): Observable<PokemonListItem[]> {
    return this.getList(1, LAST_NATIONAL_DEX_ID, generation, type).pipe(map(r => r.items));
  }

  getById(id: number | string): Observable<PokemonDetail> {
    return forkJoin({
      raw: this.fetchPokemonRaw(id),
      species: this.fetchSpeciesRaw(id)
    }).pipe(
      switchMap(({ raw, species }) => {
        const abilityNames = raw.abilities.map(a => a.ability.name);
        const moveEntries = this.pickLearnableMoves(raw.moves);

        const abilities$ = abilityNames.length === 0
          ? of([] as RawAbility[])
          : forkJoin(abilityNames.map(n => this.fetchAbilityRaw(n)));

        const moves$ = moveEntries.length === 0
          ? of([] as MoveInfo[])
          : forkJoin(moveEntries.map(e => this.fetchMoveRaw(e.moveName).pipe(
              map(m => this.toMoveInfo(m, e.learnLevel))
            )));

        return forkJoin({ abilities: abilities$, moves: moves$ }).pipe(
          map(({ abilities, moves }) => this.toDetail(raw, species, abilities, moves))
        );
      })
    );
  }

  getEvolutions(id: number | string): Observable<EvolutionChain> {
    return this.fetchSpeciesRaw(id).pipe(
      switchMap(species => {
        const url = species.evolution_chain.url;
        return this.cache.wrap(`evolution-chain:${url}`,
          () => this.http.get<RawEvolutionChain>(url));
      }),
      map(chain => this.toEvolutionTree(chain.chain))
    );
  }

  search(query: string, limit = 10): Observable<PokemonListItem[]> {
    const q = (query ?? '').trim().toLowerCase();
    if (q.length < 1) return of([]);
    return this.getPokemonIndex().pipe(
      switchMap(index => {
        const matches: { id: number; name: string }[] = [];
        for (const entry of index) {
          if (entry.id > LAST_NATIONAL_DEX_ID) continue;
          if (entry.name.includes(q) || String(entry.id).startsWith(q)) {
            matches.push(entry);
            if (matches.length >= limit) break;
          }
        }
        if (matches.length === 0) return of([] as PokemonListItem[]);
        return forkJoin(matches.map(m =>
          this.fetchPokemonRaw(m.id).pipe(map(r => this.toListItem(r)))
        ));
      })
    );
  }

  /**
   * Resuelve el id PokéAPI a partir de un nombre canónico en inglés (ej: "pikachu", "mr-mime").
   * Mirror del `IPokemonService.GetByIdAsync(name, ct)` del backend C#: una llamada directa
   * a `/pokemon/{name}` que PokéAPI acepta indistintamente con id o slug. Devuelve null si
   * PokéAPI devuelve 404 o cualquier otro error de red, para no romper el flujo de scan.
   */
  resolveIdByName(name: string): Observable<number | null> {
    const slug = (name ?? '').trim().toLowerCase();
    if (!slug) return of(null);
    return this.fetchPokemonRaw(slug, true).pipe(
      map(raw => raw?.id ?? null),
      catchError(() => of(null))
    );
  }

  /**
   * Versión ligera de `getById`: una única petición (cacheada) a `/pokemon/{id}` que devuelve
   * un `PokemonListItem` con tipos, sprite y número, sin traer habilidades ni movimientos.
   * Útil para previsualizaciones (p. ej. confirmar el resultado del escáner).
   */
  getListItemById(id: number | string): Observable<PokemonListItem> {
    return this.fetchPokemonRaw(id).pipe(map(raw => this.toListItem(raw)));
  }

  // -------- Internal: candidate id lists for paginated listing --------

  private getCandidateIds(generation?: number, type?: string, skipErrorToast = false): Observable<number[]> {
    if (type) {
      return this.getIdsByType(type, skipErrorToast).pipe(map(ids => {
        if (!generation) return ids;
        const range = GENERATION_RANGES[generation];
        if (!range) return ids;
        return ids.filter(id => id >= range.start && id <= range.end);
      }));
    }
    if (generation) {
      const range = GENERATION_RANGES[generation];
      if (!range) return of([]);
      return of(this.rangeIds(range.start, range.end));
    }
    return of(this.rangeIds(1, LAST_NATIONAL_DEX_ID));
  }

  private rangeIds(start: number, end: number): number[] {
    const out: number[] = [];
    for (let i = start; i <= end; i++) out.push(i);
    return out;
  }

  private getIdsByType(typeName: string, skipErrorToast = false): Observable<number[]> {
    const key = `type-pokemons:${typeName}`;
    return this.cache.wrap(key,
      () => this.http.get<RawTypeDetail>(`${this.baseUrl}/type/${typeName}`, this.httpOptions(skipErrorToast)).pipe(
        map(detail => detail.pokemon
          .map(p => extractIdFromUrl(p.pokemon.url))
          .filter(id => id > 0 && id <= LAST_NATIONAL_DEX_ID)
        )
      )
    );
  }

  /** Índice global de Pokémon: `{id, name}[]` (cacheado). Usado por search/lookup. */
  private getPokemonIndex(): Observable<{ id: number; name: string }[]> {
    return this.cache.wrap('pokemon-index',
      () => this.http.get<{ results: RawNameUrl[] }>(`${this.baseUrl}/pokemon?limit=20000`).pipe(
        map(res => res.results.map(r => ({
          id: extractIdFromUrl(r.url),
          name: r.name
        })).filter(e => e.id > 0))
      )
    );
  }

  // -------- Internal: raw fetch helpers (cached) --------

  private fetchPokemonRaw(id: number | string, skipErrorToast = false): Observable<RawPokemon> {
    return this.cache.wrap(`pokemon:${id}`,
      () => this.http.get<RawPokemon>(`${this.baseUrl}/pokemon/${id}`, this.httpOptions(skipErrorToast)));
  }

  /** Opciones de `HttpClient` que, opcionalmente, desactivan el toast de error global. */
  private httpOptions(skipErrorToast: boolean) {
    return skipErrorToast
      ? { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }
      : {};
  }

  private fetchSpeciesRaw(id: number | string): Observable<RawSpecies> {
    return this.cache.wrap(`species:${id}`,
      () => this.http.get<RawSpecies>(`${this.baseUrl}/pokemon-species/${id}`));
  }

  private fetchAbilityRaw(name: string): Observable<RawAbility> {
    return this.cache.wrap(`ability:${name}`,
      () => this.http.get<RawAbility>(`${this.baseUrl}/ability/${name}`));
  }

  private fetchMoveRaw(name: string): Observable<RawMove> {
    return this.cache.wrap(`move:${name}`,
      () => this.http.get<RawMove>(`${this.baseUrl}/move/${name}`));
  }

  // -------- Internal: mappers --------

  private toListItem(raw: RawPokemon): PokemonListItem {
    return {
      id: raw.id,
      number: raw.id,
      name: prettifyName(raw.name),
      types: raw.types
        .sort((a, b) => a.slot - b.slot)
        .map(t => buildPokemonType(t.type.name)),
      spriteUrl: this.bestSpriteUrl(raw),
      generation: generationForId(raw.id) ?? 0,
      stats: this.toStats(raw.stats)
    };
  }

  private toDetail(
    raw: RawPokemon,
    species: RawSpecies,
    rawAbilities: RawAbility[],
    moves: MoveInfo[]
  ): PokemonDetail {
    const stats = this.toStats(raw.stats);
    const types: PokemonType[] = raw.types.sort((a, b) => a.slot - b.slot).map(t => buildPokemonType(t.type.name));

    return {
      id: raw.id,
      number: raw.id,
      name: this.pickSpanishName(species) ?? prettifyName(raw.name),
      types,
      spriteUrl: this.bestSpriteUrl(raw),
      generation: generationForId(raw.id) ?? 0,
      stats,
      height: raw.height,
      weight: raw.weight,
      abilities: raw.abilities.map(a => prettifyName(a.ability.name)),
      shinySprite: this.bestShinySpriteUrl(raw) ?? undefined,
      description: this.pickSpanishFlavor(species) ?? undefined,
      spriteVariants: this.toSpriteVariants(raw),
      abilityDetails: this.toAbilityDetails(raw.abilities, rawAbilities),
      moves,
      gender: this.toGenderRatio(species.gender_rate),
      catchRate: species.capture_rate,
      baseExperience: raw.base_experience ?? undefined
    };
  }

  private toStats(stats: RawPokemon['stats']): PokemonStats {
    const get = (key: string) => stats.find(s => s.stat.name === key)?.base_stat ?? 0;
    const hp = get('hp');
    const attack = get('attack');
    const defense = get('defense');
    const specialAttack = get('special-attack');
    const specialDefense = get('special-defense');
    const speed = get('speed');
    return {
      hp, attack, defense, specialAttack, specialDefense, speed,
      total: hp + attack + defense + specialAttack + specialDefense + speed
    };
  }

  private bestSpriteUrl(raw: RawPokemon): string {
    return raw.sprites.other?.['official-artwork']?.front_default
      ?? raw.sprites.front_default
      ?? officialArtworkUrl(raw.id);
  }

  private bestShinySpriteUrl(raw: RawPokemon): string | null {
    return raw.sprites.other?.['official-artwork']?.front_shiny
      ?? raw.sprites.front_shiny
      ?? null;
  }

  private toSpriteVariants(raw: RawPokemon): SpriteVariants {
    const home = raw.sprites.other?.home;
    const oa = raw.sprites.other?.['official-artwork'];
    const animated = raw.sprites.versions?.['generation-v']?.['black-white']?.animated;
    const pixel5 = raw.sprites.versions?.['generation-v']?.['black-white'];

    const fallbackNormal = raw.sprites.front_default ?? defaultSpriteUrl(raw.id);
    const fallbackShiny = raw.sprites.front_shiny ?? fallbackNormal;

    return {
      home3D: {
        normal: home?.front_default ?? fallbackNormal,
        shiny: home?.front_shiny ?? fallbackShiny
      },
      officialArtwork: {
        normal: oa?.front_default ?? fallbackNormal,
        shiny: oa?.front_shiny ?? fallbackShiny
      },
      animated: {
        normal: animated?.front_default ?? fallbackNormal,
        shiny: animated?.front_shiny ?? fallbackShiny
      },
      pixelGen5: {
        normal: pixel5?.front_default ?? fallbackNormal,
        shiny: pixel5?.front_shiny ?? fallbackShiny
      }
    };
  }

  private toAbilityDetails(
    rawSlots: RawPokemon['abilities'],
    rawAbilities: RawAbility[]
  ): AbilityInfo[] {
    const byName = new Map(rawAbilities.map(a => [a.name, a]));
    return rawSlots.map(slot => {
      const ab = byName.get(slot.ability.name);
      return {
        name: prettifyName(slot.ability.name),
        slot: slot.slot,
        isHidden: slot.is_hidden,
        description: ab ? this.pickAbilityDescription(ab) : ''
      };
    });
  }

  /**
   * Idioma activo para los textos que PokéAPI sirve traducidos (habilidades, descripciones,
   * nombre de especie). Devuelve el idioma de la UI ('es'/'en') con fallback a 'es'.
   * Los códigos de idioma de PokéAPI coinciden con los de la app.
   */
  private get apiLang(): string {
    return this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'es';
  }

  private pickAbilityDescription(ab: RawAbility): string {
    const lang = this.apiLang;
    const localized = ab.flavor_text_entries.find(e => e.language.name === lang)?.flavor_text;
    if (localized) return this.cleanFlavorText(localized);
    // Fallback: flavor en inglés, luego effect_entries (en), luego el primero disponible.
    const enFlavor = ab.flavor_text_entries.find(e => e.language.name === 'en')?.flavor_text;
    if (enFlavor) return this.cleanFlavorText(enFlavor);
    const en = ab.effect_entries.find(e => e.language.name === 'en');
    if (en?.short_effect) return en.short_effect;
    if (en?.effect) return en.effect;
    return '';
  }

  private cleanFlavorText(text: string): string {
    return text.replace(/[\f\n\r\t\v]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private pickSpanishName(species: RawSpecies): string | null {
    const lang = this.apiLang;
    const entry = species.names.find(n => n.language.name === lang)
      ?? species.names.find(n => n.language.name === 'en');
    return entry?.name ?? null;
  }

  private pickSpanishFlavor(species: RawSpecies): string | null {
    const lang = this.apiLang;
    const localized = species.flavor_text_entries.filter(e => e.language.name === lang);
    if (localized.length > 0) return this.cleanFlavorText(localized[localized.length - 1].flavor_text);
    const en = species.flavor_text_entries.filter(e => e.language.name === 'en');
    if (en.length > 0) return this.cleanFlavorText(en[en.length - 1].flavor_text);
    return null;
  }

  private toGenderRatio(genderRate: number): GenderRatio {
    if (genderRate < 0) {
      return { malePercent: 0, femalePercent: 0, isGenderless: true };
    }
    const femalePercent = (genderRate / 8) * 100;
    const malePercent = 100 - femalePercent;
    return { malePercent, femalePercent, isGenderless: false };
  }

  /**
   * Selecciona los movimientos a presentar: aprendidos por nivel en el version_group
   * más reciente disponible. Limitado para no disparar cientos de fetches.
   */
  private pickLearnableMoves(rawMoves: RawMoveEntry[]): { moveName: string; learnLevel: number }[] {
    if (rawMoves.length === 0) return [];

    // Reúne todos los version_groups en los que el Pokémon aprende algún movimiento por nivel,
    // y elige el último (PokéAPI los devuelve en orden cronológico aproximado).
    const versionGroupOrder = new Map<string, number>();
    rawMoves.forEach(m => m.version_group_details.forEach(v => {
      if (!versionGroupOrder.has(v.version_group.name)) {
        versionGroupOrder.set(v.version_group.name, versionGroupOrder.size);
      }
    }));
    const orderedGroups = Array.from(versionGroupOrder.keys());
    if (orderedGroups.length === 0) return [];
    const latestGroup = orderedGroups[orderedGroups.length - 1];

    const picks: { moveName: string; learnLevel: number }[] = [];
    for (const m of rawMoves) {
      const detail = m.version_group_details.find(v =>
        v.version_group.name === latestGroup && v.move_learn_method.name === 'level-up'
      );
      if (detail) picks.push({ moveName: m.move.name, learnLevel: detail.level_learned_at });
    }

    picks.sort((a, b) => a.learnLevel - b.learnLevel || a.moveName.localeCompare(b.moveName));
    // Cap defensivo. La mayoría tienen 25-40 movimientos por nivel; vale con 60.
    return picks.slice(0, 60);
  }

  private toMoveInfo(raw: RawMove, learnLevel: number): MoveInfo {
    return {
      name: prettifyName(raw.name),
      type: buildPokemonType(raw.type.name),
      power: raw.power,
      accuracy: raw.accuracy,
      pp: raw.pp ?? 0,
      damageClass: raw.damage_class?.name ?? 'status',
      learnLevel
    };
  }

  private toEvolutionTree(node: RawEvolutionNode): EvolutionNode {
    const id = extractIdFromUrl(node.species.url);
    const method = this.summarizeEvolutionDetails(node.evolution_details);
    return {
      pokemonId: id,
      name: prettifyName(node.species.name),
      spriteUrl: officialArtworkUrl(id),
      evolutionMethod: method,
      evolvesTo: (node.evolves_to ?? []).map(child => this.toEvolutionTree(child))
    };
  }

  private summarizeEvolutionDetails(details: RawEvolutionNode['evolution_details']): string | null {
    if (!details || details.length === 0) return null;
    const d = details[0];
    const t = this.translate;
    const parts: string[] = [];
    // Trigger: clave por slug con fallback al texto capitalizado si no está traducido.
    const triggerKey = `evolutionTrigger.${d.trigger.name}`;
    const triggerText = t.instant(triggerKey);
    parts.push(triggerText === triggerKey ? evolutionTriggerEs(d.trigger.name) : triggerText);
    if (d.min_level) parts.push(t.instant('evolutionDetail.level', { level: d.min_level }));
    if (d.item) parts.push(prettifyName(d.item.name));
    if (d.held_item) parts.push(t.instant('evolutionDetail.holds', { item: prettifyName(d.held_item.name) }));
    if (d.min_happiness != null) parts.push(t.instant('evolutionDetail.happiness', { value: d.min_happiness }));
    if (d.known_move) parts.push(t.instant('evolutionDetail.knowsMove', { move: prettifyName(d.known_move.name) }));
    if (d.time_of_day) {
      parts.push(
        d.time_of_day === 'day' ? t.instant('evolutionDetail.day')
        : d.time_of_day === 'night' ? t.instant('evolutionDetail.night')
        : d.time_of_day
      );
    }
    if (d.location) parts.push(t.instant('evolutionDetail.location', { location: prettifyName(d.location.name) }));
    return parts.join(' · ');
  }
}
