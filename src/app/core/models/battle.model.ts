import { PokemonListItem } from './pokemon.model';

export interface BattleRequest {
  pokemon1Id: number;
  pokemon2Id: number;
}

export interface BattleResult {
  pokemon1: PokemonListItem;
  pokemon2: PokemonListItem;
  winner: number; // 0=empate, 1=pokemon1, 2=pokemon2
  pokemon1TotalStats: number;
  pokemon2TotalStats: number;
  pokemon1TypeAdvantage: number;
  pokemon2TypeAdvantage: number;
  pokemon1Score: number;
  pokemon2Score: number;
  explanation: string;
}
