import { PokemonListItem } from './pokemon.model';

export interface PokemonListResponse {
  items: PokemonListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ErrorResponse {
  status: number;
  title: string;
  detail: string;
  timestamp?: string;
  errors?: { field: string; message: string }[];
}

export interface HealthResponse {
  status: 'Healthy' | 'Unhealthy';
  timestamp: string;
  version: string;
  pokeApiStatus: 'Connected' | 'Disconnected' | 'Unknown';
}
