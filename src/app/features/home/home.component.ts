import { Component, signal, computed, inject, OnInit, OnDestroy, AfterViewInit, ChangeDetectionStrategy, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Skeleton } from 'primeng/skeleton';
import { AutoComplete, AutoCompleteCompleteEvent, AutoCompleteSelectEvent } from 'primeng/autocomplete';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PokemonService } from '../../core/services/pokemon.service';
import { GenerationService } from '../../core/services/generation.service';
import { TypeService } from '../../core/services/type.service';
import { PokemonListItem, Generation, PokemonType } from '../../core/models';
import { PokemonCardComponent } from '../../shared/components/pokemon-card/pokemon-card.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message/error-message.component';
import { TypeBadgeComponent } from '../../shared/components/type-badge/type-badge.component';

@Component({
  selector: 'app-home',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    Skeleton,
    AutoComplete,
    PokemonCardComponent,
    LoadingSpinnerComponent,
    ErrorMessageComponent,
    TypeBadgeComponent,
    TranslatePipe
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('scrollSentinel') private scrollSentinel!: ElementRef<HTMLDivElement>;
  private observer?: IntersectionObserver;
  private pokemonService = inject(PokemonService);
  private generationService = inject(GenerationService);
  private typeService = inject(TypeService);
  private router = inject(Router);
  private translate = inject(TranslateService);

  // Autocompletado
  searchValue: PokemonListItem | string = '';
  searchSuggestions = signal<PokemonListItem[]>([]);

  // Estado de datos
  pokemons = signal<PokemonListItem[]>([]);
  generations = signal<Generation[]>([]);
  types = signal<PokemonType[]>([]);

  // Estado de UI
  loading = signal<boolean>(true);
  loadingMore = signal<boolean>(false);
  error = signal<string | null>(null);

  // Paginación interna
  private currentPage = signal<number>(1);
  private totalPages = signal<number>(0);
  totalCount = signal<number>(0);
  selectedGeneration = signal<number | undefined>(undefined);
  selectedType = signal<string | undefined>(undefined);

  // Computed
  hasResults = computed(() => this.pokemons().length > 0);
  hasMore = computed(() => this.currentPage() < this.totalPages());

  // Placeholders para skeleton grid (12 tarjetas mientras carga)
  readonly skeletonPlaceholders = Array.from({ length: 12 });

  ngOnInit(): void {
    this.loadFilters();
    this.loadPokemons(1);
  }

  ngAfterViewInit(): void {
    this.setupIntersectionObserver();
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private setupIntersectionObserver(): void {
    this.observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && this.hasMore() && !this.loading() && !this.loadingMore()) {
          this.loadPokemons(this.currentPage() + 1, true);
        }
      },
      { rootMargin: '200px' }
    );
    this.observer.observe(this.scrollSentinel.nativeElement);
  }

  loadFilters(): void {
    this.generationService.getAll().subscribe({
      next: (data) => this.generations.set(data),
      error: (err) => console.error('Error al cargar generaciones:', err)
    });

    this.typeService.getAll().subscribe({
      next: (data) => this.types.set(data),
      error: (err) => console.error('Error al cargar tipos:', err)
    });
  }

  loadPokemons(page = 1, append = false): void {
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
      this.pokemons.set([]);
    }
    this.error.set(null);

    this.pokemonService
      .getList(page, 20, this.selectedGeneration(), this.selectedType())
      .subscribe({
        next: (response) => {
          if (append) {
            this.pokemons.update(current => [...current, ...response.items]);
          } else {
            this.pokemons.set(response.items);
          }
          this.currentPage.set(page);
          this.totalCount.set(response.totalCount);
          this.totalPages.set(response.totalPages);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
        error: () => {
          this.error.set(this.translate.instant('home.loadError'));
          this.loading.set(false);
          this.loadingMore.set(false);
        }
      });
  }

  onGenerationChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedGeneration.set(value ? parseInt(value, 10) : undefined);
    this.loadPokemons(1);
  }

  onSearchComplete(event: AutoCompleteCompleteEvent): void {
    const query = (event.query ?? '').trim();
    if (query.length < 2) {
      this.searchSuggestions.set([]);
      return;
    }
    this.pokemonService.search(query, 10).subscribe({
      next: (results) => this.searchSuggestions.set(results),
      error: () => this.searchSuggestions.set([])
    });
  }

  onSearchSelect(event: AutoCompleteSelectEvent): void {
    const item = event.value as PokemonListItem;
    if (item?.id) {
      // Reset value so the input clears after navigation.
      this.searchValue = '';
      this.searchSuggestions.set([]);
      this.router.navigate(['/pokemon', item.id]);
    }
  }

  selectType(typeNameEn: string | null): void {
    this.selectedType.set(typeNameEn ?? undefined);
    this.loadPokemons(1);
  }

  clearFilters(): void {
    this.selectedGeneration.set(undefined);
    this.selectedType.set(undefined);
    this.loadPokemons(1);
  }

  retry(): void {
    this.loadPokemons(this.currentPage() > 1 ? this.currentPage() : 1);
  }
}
