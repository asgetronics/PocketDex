import { Component, signal, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';
import { BattleService } from '../../core/services/battle.service';
import { PokemonService } from '../../core/services/pokemon.service';
import { BattleResult, PokemonListItem } from '../../core/models';
import { TypeBadgeComponent } from '../../shared/components/type-badge/type-badge.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message/error-message.component';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-battle',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    TypeBadgeComponent,
    LoadingSpinnerComponent,
    ErrorMessageComponent,
    TranslatePipe
  ],
  templateUrl: './battle.component.html',
  styleUrl: './battle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BattleComponent implements OnInit {
  private battleService = inject(BattleService);
  private pokemonService = inject(PokemonService);
  private translate = inject(TranslateService);

  // Estado de datos
  availablePokemons = signal<PokemonListItem[]>([]);
  battleResult = signal<BattleResult | null>(null);

  // Selectores de Pokémon
  pokemon1Id = signal<number | null>(null);
  pokemon2Id = signal<number | null>(null);

  // Estado de UI
  loading = signal<boolean>(false);
  loadingPokemons = signal<boolean>(true);
  error = signal<string | null>(null);
  battleInProgress = signal<boolean>(false);

  // Autocomplete
  searchTerm1 = signal<string>('');
  searchTerm2 = signal<string>('');
  showDropdown1 = signal<boolean>(false);
  showDropdown2 = signal<boolean>(false);

  ngOnInit(): void {
    this.loadPokemonList();
  }

  loadPokemonList(): void {
    this.loadingPokemons.set(true);
    
    // Cargar los primeros 151 Pokémon (Gen I) en múltiples páginas
    // pageSize máximo permitido por la API es 50
    // 151 pokémons = 4 páginas (50 + 50 + 50 + 1)
    const pageSize = 50;
    const totalPokemons = 151;
    const totalPages = Math.ceil(totalPokemons / pageSize);
    
    // Crear array de observables para cada página
    const pageRequests = [];
    for (let page = 1; page <= totalPages; page++) {
      pageRequests.push(this.pokemonService.getList(page, pageSize, 1)); // generation=1 para Gen I
    }
    
    // Ejecutar todas las peticiones en paralelo y concatenar resultados
    forkJoin(pageRequests).pipe(
      map(responses => {
        // Concatenar todos los items de las respuestas
        const allPokemons: PokemonListItem[] = [];
        responses.forEach(response => {
          allPokemons.push(...response.items);
        });
        return allPokemons;
      })
    ).subscribe({
      next: (allPokemons) => {
        this.availablePokemons.set(allPokemons);
        this.loadingPokemons.set(false);
      },
      error: (err) => {
        console.error('Error al cargar lista de Pokémon:', err);
        this.error.set(this.translate.instant('battle.errorLoadList'));
        this.loadingPokemons.set(false);
      }
    });
  }

  getFilteredPokemons(searchTerm: string): PokemonListItem[] {
    if (!searchTerm) return this.availablePokemons();
    return this.availablePokemons().filter(p =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.number.toString().includes(searchTerm)
    );
  }

  selectPokemon1(pokemon: PokemonListItem): void {
    this.pokemon1Id.set(pokemon.id);
    this.searchTerm1.set(pokemon.name);
    this.showDropdown1.set(false);
  }

  selectPokemon2(pokemon: PokemonListItem): void {
    this.pokemon2Id.set(pokemon.id);
    this.searchTerm2.set(pokemon.name);
    this.showDropdown2.set(false);
  }

  onBlurDropdown1(): void {
    setTimeout(() => this.showDropdown1.set(false), 200);
  }

  onBlurDropdown2(): void {
    setTimeout(() => this.showDropdown2.set(false), 200);
  }

  getSelectedPokemon1(): PokemonListItem | null {
    const id = this.pokemon1Id();
    if (!id) return null;
    return this.availablePokemons().find(p => p.id === id) || null;
  }

  getSelectedPokemon2(): PokemonListItem | null {
    const id = this.pokemon2Id();
    if (!id) return null;
    return this.availablePokemons().find(p => p.id === id) || null;
  }

  canStartBattle(): boolean {
    return this.pokemon1Id() !== null && this.pokemon2Id() !== null && !this.loading();
  }

  startBattle(): void {
    if (!this.canStartBattle()) return;

    this.loading.set(true);
    this.error.set(null);
    this.battleInProgress.set(true);

    this.battleService.simulate(this.pokemon1Id()!, this.pokemon2Id()!).subscribe({
      next: (result) => {
        this.battleResult.set(result);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error al simular batalla:', err);
        this.error.set(this.translate.instant('battle.errorSimulate'));
        this.loading.set(false);
        this.battleInProgress.set(false);
      }
    });
  }

  resetBattle(): void {
    this.battleResult.set(null);
    this.battleInProgress.set(false);
  }

  changePokemon(): void {
    this.pokemon1Id.set(null);
    this.pokemon2Id.set(null);
    this.searchTerm1.set('');
    this.searchTerm2.set('');
    this.battleResult.set(null);
    this.battleInProgress.set(false);
    this.error.set(null);
  }

  getWinnerText(): string {
    const result = this.battleResult();
    if (!result) return '';
    if (result.winner === 0) return this.translate.instant('battle.draw');
    if (result.winner === 1) return this.translate.instant('battle.winner', { name: result.pokemon1.name });
    return this.translate.instant('battle.winner', { name: result.pokemon2.name });
  }
}
