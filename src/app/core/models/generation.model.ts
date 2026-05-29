export interface Generation {
  id: number;
  name: string;
  /** Numeral romano de la generación (I, II, …) para componer el nombre traducido en la vista. */
  roman: string;
  region: string;
  pokemonStart: number;
  pokemonEnd: number;
}
