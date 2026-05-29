/**
 * Mapas estáticos y constantes derivadas de PokéAPI v2.
 * Concentrar aquí los detalles "well-known" evita docenas de roundtrips de red
 * para datos que no cambian (colores de tipos, traducciones, rangos por generación).
 */

import { PokemonType } from '../models';

/** Color canónico (Showdown/Bulbapedia) por tipo. */
export const TYPE_COLORS: Record<string, string> = {
  normal: '#A8A77A',
  fire: '#EE8130',
  water: '#6390F0',
  electric: '#F7D02C',
  grass: '#7AC74C',
  ice: '#96D9D6',
  fighting: '#C22E28',
  poison: '#A33EA1',
  ground: '#E2BF65',
  flying: '#A98FF3',
  psychic: '#F95587',
  bug: '#A6B91A',
  rock: '#B6A136',
  ghost: '#735797',
  dragon: '#6F35FC',
  dark: '#705746',
  steel: '#B7B7CE',
  fairy: '#D685AD'
};

/** Nombre en español por tipo (clave = nombre en inglés en minúsculas). */
export const TYPE_NAMES_ES: Record<string, string> = {
  normal: 'Normal',
  fire: 'Fuego',
  water: 'Agua',
  electric: 'Eléctrico',
  grass: 'Planta',
  ice: 'Hielo',
  fighting: 'Lucha',
  poison: 'Veneno',
  ground: 'Tierra',
  flying: 'Volador',
  psychic: 'Psíquico',
  bug: 'Bicho',
  rock: 'Roca',
  ghost: 'Fantasma',
  dragon: 'Dragón',
  dark: 'Siniestro',
  steel: 'Acero',
  fairy: 'Hada'
};

/** Conjunto de los 18 tipos "principales" (excluye `unknown` y `shadow`). */
export const MAIN_TYPE_NAMES: string[] = Object.keys(TYPE_NAMES_ES);

/** ID PokéAPI por nombre de tipo. */
export const TYPE_IDS: Record<string, number> = {
  normal: 1, fighting: 2, flying: 3, poison: 4, ground: 5, rock: 6,
  bug: 7, ghost: 8, steel: 9, fire: 10, water: 11, grass: 12,
  electric: 13, psychic: 14, ice: 15, dragon: 16, dark: 17, fairy: 18
};

/** Rangos de National Pokédex por generación (ids = id de pokemon = id de species para forma por defecto). */
export const GENERATION_RANGES: Record<number, { start: number; end: number; region: string }> = {
  1: { start: 1,   end: 151,  region: 'Kanto' },
  2: { start: 152, end: 251,  region: 'Johto' },
  3: { start: 252, end: 386,  region: 'Hoenn' },
  4: { start: 387, end: 493,  region: 'Sinnoh' },
  5: { start: 494, end: 649,  region: 'Teselia' },
  6: { start: 650, end: 721,  region: 'Kalos' },
  7: { start: 722, end: 809,  region: 'Alola' },
  8: { start: 810, end: 905,  region: 'Galar' },
  9: { start: 906, end: 1025, region: 'Paldea' }
};

/** Total de especies cubiertas por GENERATION_RANGES (1..LAST_NATIONAL_DEX_ID). */
export const LAST_NATIONAL_DEX_ID = 1025;

const ROMAN: Record<number, string> = {
  1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX'
};

/** Devuelve el número de generación al que pertenece un id de Pokémon (1-9), o undefined si fuera de rango. */
export function generationForId(id: number): number | undefined {
  for (const [gen, range] of Object.entries(GENERATION_RANGES)) {
    if (id >= range.start && id <= range.end) return Number(gen);
  }
  return undefined;
}

export function generationDisplayName(gen: number): string {
  return `Generación ${ROMAN[gen] ?? gen}`;
}

/** Numeral romano de una generación (1 → "I"), o el número como string si está fuera de rango. */
export function generationRoman(gen: number): string {
  return ROMAN[gen] ?? String(gen);
}

/** Construye un PokemonType "ligero" a partir del nombre interno (inglés en minúsculas). */
export function buildPokemonType(nameEn: string): PokemonType {
  return {
    id: TYPE_IDS[nameEn] ?? 0,
    name: TYPE_NAMES_ES[nameEn] ?? capitalize(nameEn),
    nameEn,
    color: TYPE_COLORS[nameEn] ?? '#777777'
  };
}

export function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Convierte un slug PokéAPI ("mr-mime", "tapu-koko") a un nombre legible ("Mr-Mime", "Tapu Koko"). */
export function prettifyName(slug: string): string {
  if (!slug) return slug;
  return slug
    .split('-')
    .map(part => capitalize(part))
    .join(' ');
}

/** Extrae el id terminal de cualquier URL PokéAPI (`.../pokemon/25/` → 25). */
export function extractIdFromUrl(url: string): number {
  const m = url.match(/\/(\d+)\/?$/);
  return m ? Number(m[1]) : 0;
}

/** Sprite "official artwork" por id sin necesitar un fetch. */
export function officialArtworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

/** Sprite por defecto (pixel art) por id sin necesitar un fetch. */
export function defaultSpriteUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

const MOVE_LEARN_METHOD_ES: Record<string, string> = {
  'level-up': 'Por nivel',
  machine: 'MT/MO',
  egg: 'Huevo',
  tutor: 'Maestro',
  'form-change': 'Cambio de forma',
  other: 'Otro'
};

export function moveLearnMethodEs(slug: string): string {
  return MOVE_LEARN_METHOD_ES[slug] ?? capitalize(slug);
}

const EVOLUTION_TRIGGER_ES: Record<string, string> = {
  'level-up': 'Subir nivel',
  trade: 'Intercambio',
  'use-item': 'Usar objeto',
  shed: 'Mudar',
  spin: 'Girar',
  'tower-of-darkness': 'Torre Oscura',
  'tower-of-waters': 'Torre Acuática',
  'three-critical-hits': 'Tres golpes críticos',
  'take-damage': 'Recibir daño',
  other: 'Otro'
};

export function evolutionTriggerEs(slug: string): string {
  return EVOLUTION_TRIGGER_ES[slug] ?? capitalize(slug);
}
