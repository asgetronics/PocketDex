export interface RecognitionAlternative {
  name: string;
  confidence: number;
  pokemonId?: number | null;
}

export interface RecognitionResponse {
  pokemonId?: number | null;
  pokemonName: string;
  confidence: number;
  alternatives: RecognitionAlternative[];
  parsed: boolean;
}
