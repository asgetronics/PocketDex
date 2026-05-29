import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Generation } from '../models';
import { GENERATION_RANGES, generationDisplayName, generationRoman } from './poke-api.helpers';

/**
 * Servicio de generaciones. Los rangos son estables (las generaciones no se renumeran),
 * así que los servimos desde un mapa estático sin tocar la red.
 */
@Injectable({ providedIn: 'root' })
export class GenerationService {
  getAll(): Observable<Generation[]> {
    const items: Generation[] = Object.entries(GENERATION_RANGES).map(([key, range]) => {
      const id = Number(key);
      return {
        id,
        name: generationDisplayName(id),
        roman: generationRoman(id),
        region: range.region,
        pokemonStart: range.start,
        pokemonEnd: range.end
      };
    });
    return of(items);
  }
}
