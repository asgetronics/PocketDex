import { ChangeDetectionStrategy, Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, of, debounceTime, switchMap, catchError } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PokemonListItem } from '../../core/models';
import { PokemonService } from '../../core/services/pokemon.service';
import { CounterService, CounterCandidate } from '../../core/services/counter.service';
import { LlmService, ChatMessage } from '../../core/services/llm.service';
import { LanguageService } from '../../core/services/language.service';
import { GENERATION_RANGES } from '../../core/services/poke-api.helpers';
import { TypeBadgeComponent } from '../../shared/components/type-badge/type-badge.component';
import { MarkdownPipe } from '../../shared/pipes/markdown.pipe';
import { environment } from '../../../environments/environment';

const MAX_TARGETS = 6;

/**
 * "Mejores counters contra X": el usuario elige uno o varios objetivos (equipo) y una generación
 * como pool de candidatos. `CounterService` calcula un ranking determinista (tabla de tipos + stats)
 * que se muestra como tarjetas fiables, y el LLM redacta un análisis usando SOLO esos candidatos.
 */
@Component({
  selector: 'app-counters',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TypeBadgeComponent, TranslatePipe, MarkdownPipe],
  templateUrl: './counters.component.html',
  styleUrl: './counters.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CountersComponent implements OnInit {
  private pokemonService = inject(PokemonService);
  private counterService = inject(CounterService);
  private llm = inject(LlmService);
  private lang = inject(LanguageService);
  private translate = inject(TranslateService);

  protected searchTerm = '';
  protected readonly searchSuggestions = signal<PokemonListItem[]>([]);
  protected readonly showDropdown = signal(false);
  private readonly search$ = new Subject<string>();

  protected readonly targets = signal<PokemonListItem[]>([]);
  protected readonly selectedGeneration = signal<number>(1);

  protected readonly candidates = signal<CounterCandidate[]>([]);
  protected readonly analysis = signal<string | null>(null);
  protected readonly computing = signal(false);
  protected readonly analyzing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly generations = Object.keys(GENERATION_RANGES)
    .map(Number)
    .map(id => ({ id, region: GENERATION_RANGES[id].region }));

  // ---- Selección de objetivos ----

  ngOnInit(): void {
    // Búsqueda sobre toda la Pokédex con debounce (como la home, pero con dropdown propio).
    this.search$.pipe(
      debounceTime(250),
      switchMap(q => q.trim().length < 2
        ? of([] as PokemonListItem[])
        : this.pokemonService.search(q, 10).pipe(catchError(() => of([] as PokemonListItem[]))))
    ).subscribe(results => this.searchSuggestions.set(results));
  }

  protected onSearchInput(value: string): void {
    this.searchTerm = value;
    this.showDropdown.set(true);
    this.search$.next(value);
  }

  protected selectTarget(item: PokemonListItem): void {
    this.searchTerm = '';
    this.searchSuggestions.set([]);
    this.showDropdown.set(false);
    if (!item?.id) return;
    if (this.targets().some(t => t.id === item.id)) return;
    if (this.targets().length >= MAX_TARGETS) return;
    this.targets.update(list => [...list, item]);
  }

  /** Oculta el desplegable con un pequeño retardo para permitir el click en una opción. */
  protected hideDropdownSoon(): void {
    setTimeout(() => this.showDropdown.set(false), 150);
  }

  protected removeTarget(id: number): void {
    this.targets.update(list => list.filter(t => t.id !== id));
  }

  protected onGenerationChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedGeneration.set(parseInt(value, 10));
  }

  // ---- Análisis ----

  protected analyze(): void {
    const targets = this.targets();
    if (targets.length === 0 || this.computing()) return;

    this.error.set(null);
    this.analysis.set(null);
    this.candidates.set([]);
    this.computing.set(true);

    this.counterService.findCounters(targets.map(t => t.id), this.selectedGeneration()).subscribe({
      next: candidates => {
        this.candidates.set(candidates);
        this.computing.set(false);
        this.runAnalysis(targets, candidates);
      },
      error: () => {
        this.computing.set(false);
        this.error.set(this.translate.instant('counters.error'));
      }
    });
  }

  private runAnalysis(targets: PokemonListItem[], candidates: CounterCandidate[]): void {
    if (candidates.length === 0) return;
    this.analyzing.set(true);

    this.llm.chat(this.buildAnalysisMessages(targets, candidates), { temperature: 0.5 }).subscribe({
      next: text => {
        this.analysis.set(text.trim());
        this.analyzing.set(false);
      },
      error: () => {
        this.analyzing.set(false);
        this.error.set(this.translate.instant('counters.analysisError'));
      }
    });
  }

  private buildAnalysisMessages(targets: PokemonListItem[], candidates: CounterCandidate[]): ChatMessage[] {
    const language = this.lang.current() === 'es' ? 'Spanish (español)' : 'English';
    const round = (n: number) => Math.round(n * 100) / 100;

    const system = environment.prompts.counters.replace(/\{language\}/g, language);

    const targetsText = targets
      .map(t => `${t.name} [${t.types.map(x => x.nameEn).join('/')}]`)
      .join('; ');

    const candidatesText = candidates
      .map((c, i) => `${i + 1}. ${c.item.name} [${c.item.types.map(x => x.nameEn).join('/')}] — `
        + `offensive x${round(c.offensive)}, defensive x${round(c.defensive)}, base stat total ${c.item.stats.total}`)
      .join('\n');

    const user = `Targets: ${targetsText}\n\nCandidate counters (already ranked):\n${candidatesText}`;

    return [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ];
  }
}
