export interface PokemonType {
  id: number;
  name: string;
  nameEn: string;
  color: string;
}

export interface PokemonListItem {
  id: number;
  name: string;
  number: number;
  types: PokemonType[];
  spriteUrl: string;
  generation: number;
}

export interface PokemonStats {
  hp: number;
  attack: number;
  defense: number;
  specialAttack: number;
  specialDefense: number;
  speed: number;
  total: number;
}

export interface EvolutionNode {
  pokemonId: number;
  name: string;
  spriteUrl: string;
  evolutionMethod?: string | null;
  evolvesTo: EvolutionNode[];
}

export type EvolutionChain = EvolutionNode;

export interface SpritePair {
  normal: string;
  shiny: string;
}

export interface SpriteVariants {
  home3D: SpritePair;
  officialArtwork: SpritePair;
  animated: SpritePair;
  pixelGen5: SpritePair;
}

export interface AbilityInfo {
  name: string;
  slot: number;
  isHidden: boolean;
  description: string;
}

export interface MoveInfo {
  name: string;
  type: PokemonType;
  power: number | null;
  accuracy: number | null;
  pp: number;
  damageClass: string;
  learnLevel: number;
}

export interface GenderRatio {
  malePercent: number;
  femalePercent: number;
  isGenderless: boolean;
}

export interface PokemonDetail extends PokemonListItem {
  stats: PokemonStats;
  height: number;
  weight: number;
  abilities: string[];
  shinySprite?: string;
  description?: string;
  spriteVariants?: SpriteVariants;
  abilityDetails?: AbilityInfo[];
  moves?: MoveInfo[];
  gender?: GenderRatio;
  catchRate?: number;
  baseExperience?: number;
}
