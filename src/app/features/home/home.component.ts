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
import { NaturalSearchService, NlFilterSpec, StatKey } from '../../core/services/natural-search.service';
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
  private naturalSearch = inject(NaturalSearchService);
  private router = inject(Router);
  private translate = inject(TranslateService);

  // Autocompletado
  searchValue: PokemonListItem | string = '';
  searchSuggestions = signal<PokemonListItem[]>([]);

  // Búsqueda en lenguaje natural
  nlQuery = '';
  nlActive = signal<boolean>(false);
  nlLoading = signal<boolean>(false);
  nlError = signal<string | null>(null);
  nlResults = signal<PokemonListItem[]>([]);
  nlSpec = signal<NlFilterSpec | null>(null);
  nlLimitedGen1 = signal<boolean>(false);
  nlQueryLabel = signal<string>('');
  nlSummary = computed<string>(() => this.buildNlSummary(this.nlSpec()));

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
        if (entry.isIntersecting && !this.nlActive() && this.hasMore() && !this.loading() && !this.loadingMore()) {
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

  // ---- Búsqueda en lenguaje natural ----

  runNaturalSearch(): void {
    const query = this.nlQuery.trim();
    if (!query || this.nlLoading()) return;

    this.nlLoading.set(true);
    this.nlError.set(null);
    this.nlQueryLabel.set(query);

    this.naturalSearch.search(query).subscribe({
      next: ({ items, spec, limitedToGen1 }) => {
        this.nlResults.set(items);
        this.nlSpec.set(spec);
        this.nlLimitedGen1.set(limitedToGen1);
        this.nlActive.set(true);
        this.nlLoading.set(false);
      },
      error: () => {
        this.nlError.set(this.translate.instant('home.nlError'));
        this.nlLoading.set(false);
      }
    });
  }

  clearNaturalSearch(): void {
    this.nlActive.set(false);
    this.nlQuery = '';
    this.nlResults.set([]);
    this.nlSpec.set(null);
    this.nlError.set(null);
  }

  private buildNlSummary(spec: NlFilterSpec | null): string {
    if (!spec) return '';
    const parts: string[] = [];
    if (spec.type) parts.push(this.translate.instant('types.' + spec.type));
    if (spec.generation) {
      parts.push(this.translate.instant('generation.label', { roman: this.toRoman(spec.generation) }));
    }
    for (const f of spec.statFilters ?? []) {
      parts.push(`${this.statLabel(f.stat)} ${f.op} ${f.value}`);
    }
    if (spec.sortBy) {
      const arrow = spec.sortBy.order === 'asc' ? '↑' : '↓';
      parts.push(`${this.statLabel(spec.sortBy.stat)} ${arrow}`);
    }
    return parts.join(' · ');
  }

  private statLabel(stat: StatKey): string {
    const keys: Record<StatKey, string> = {
      hp: 'pokemonDetail.statHp',
      attack: 'pokemonDetail.statAttack',
      defense: 'pokemonDetail.statDefense',
      specialAttack: 'pokemonDetail.statSpecialAttack',
      specialDefense: 'pokemonDetail.statSpecialDefense',
      speed: 'pokemonDetail.statSpeed',
      total: 'pokemonDetail.total'
    };
    return this.translate.instant(keys[stat]);
  }

  private toRoman(gen: number): string {
    const romans: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX' };
    return romans[gen] ?? String(gen);
  }
}
