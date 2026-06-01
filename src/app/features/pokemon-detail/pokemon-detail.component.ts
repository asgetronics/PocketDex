import { Component, signal, computed, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { PokemonService } from '../../core/services/pokemon.service';
import { PokemonDetail, EvolutionChain } from '../../core/models';
import { TypeBadgeComponent } from '../../shared/components/type-badge/type-badge.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { ErrorMessageComponent } from '../../shared/components/error-message/error-message.component';
import { EvolutionChainComponent } from '../../shared/components/evolution-chain/evolution-chain.component';
import { TypeEffectivenessPanelComponent } from '../../shared/components/type-effectiveness-panel/type-effectiveness-panel.component';
import { SpriteGalleryComponent } from '../../shared/components/sprite-gallery/sprite-gallery.component';
import { AbilityCardComponent } from '../../shared/components/ability-card/ability-card.component';
import { SpeciesInfoComponent } from '../../shared/components/species-info/species-info.component';
import { MovesTableComponent } from '../../shared/components/moves-table/moves-table.component';
import { ProfessorChatComponent } from './professor-chat/professor-chat.component';
import { UIChart } from 'primeng/chart';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-pokemon-detail',
  imports: [
    CommonModule,
    TypeBadgeComponent,
    LoadingSpinnerComponent,
    ErrorMessageComponent,
    EvolutionChainComponent,
    TypeEffectivenessPanelComponent,
    SpriteGalleryComponent,
    AbilityCardComponent,
    SpeciesInfoComponent,
    MovesTableComponent,
    ProfessorChatComponent,
    UIChart,
    TranslatePipe
  ],
  templateUrl: './pokemon-detail.component.html',
  styleUrl: './pokemon-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PokemonDetailComponent implements OnInit {
  private pokemonService = inject(PokemonService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private translate = inject(TranslateService);

  // Estado de datos
  pokemon = signal<PokemonDetail | null>(null);
  evolutionChain = signal<EvolutionChain | null>(null);

  // Estado de UI
  loading = signal<boolean>(true);
  error = signal<string | null>(null);
  showShiny = signal<boolean>(false);
  loadingEvolutions = signal<boolean>(false);

  generationLabel = computed<string>(() => {
    const gen = this.pokemon()?.generation;
    if (!gen) return '';
    const romans: Record<number, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX' };
    return this.translate.instant('pokemonDetail.generationLabel', { roman: romans[gen] ?? gen });
  });

  radarData = computed(() => {
    const stats = this.pokemon()?.stats;
    if (!stats) return null;
    const typeColor = this.pokemon()!.types?.[0]?.color ?? '#3b4cca';
    return {
      labels: [
        this.translate.instant('pokemonDetail.statHp'),
        this.translate.instant('pokemonDetail.statAttack'),
        this.translate.instant('pokemonDetail.statDefense'),
        this.translate.instant('pokemonDetail.statSpecialAttack'),
        this.translate.instant('pokemonDetail.statSpecialDefense'),
        this.translate.instant('pokemonDetail.statSpeed')
      ],
      datasets: [{
        label: this.translate.instant('pokemonDetail.statistics'),
        data: [stats.hp, stats.attack, stats.defense, stats.specialAttack, stats.specialDefense, stats.speed],
        backgroundColor: typeColor + '33',
        borderColor: typeColor,
        borderWidth: 2,
        pointBackgroundColor: typeColor,
        pointBorderColor: '#fff',
        pointBorderWidth: 1,
        pointRadius: 4
      }]
    };
  });

  radarOptions = {
    responsive: true,
    maintainAspectRatio: true,
    scales: {
      r: {
        min: 0,
        max: 255,
        ticks: { stepSize: 51, display: false },
        grid: { color: 'rgba(0,0,0,0.08)' },
        angleLines: { color: 'rgba(0,0,0,0.08)' },
        pointLabels: { font: { size: 12, weight: '600' }, color: '#666' }
      }
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (context: any) => `${context.label}: ${context.raw}`
        }
      }
    }
  };

  ngOnInit(): void {
    // Subscribe (not snapshot) so navigating between /pokemon/:id routes
    // reloads the data when Angular reuses this component instance.
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.loadPokemon(id);
      } else {
        this.router.navigate(['/home']);
      }
    });
  }

  loadPokemon(id: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.evolutionChain.set(null);
    this.showShiny.set(false);

    this.pokemonService.getById(id).subscribe({
      next: (data) => {
        this.pokemon.set(data);
        this.loading.set(false);
        this.loadEvolutions(id);
      },
      error: (err) => {
        console.error('Error al cargar Pokémon:', err);
        if (err.status === 404) {
          this.error.set(this.translate.instant('pokemonDetail.errorNotFound'));
        } else {
          this.error.set(this.translate.instant('pokemonDetail.errorLoad'));
        }
        this.loading.set(false);
      }
    });
  }

  loadEvolutions(id: string): void {
    this.loadingEvolutions.set(true);
    this.pokemonService.getEvolutions(id).subscribe({
      next: (data) => {
        this.evolutionChain.set(data);
        this.loadingEvolutions.set(false);
      },
      error: (err) => {
        console.error('Error al cargar evoluciones:', err);
        this.loadingEvolutions.set(false);
      }
    });
  }

  getSpriteUrl(): string {
    const poke = this.pokemon();
    if (!poke) return '';
    return this.showShiny() && poke.shinySprite ? poke.shinySprite : poke.spriteUrl;
  }

  retry(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadPokemon(id);
    }
  }

  goBack(): void {
    this.router.navigate(['/home']);
  }
}
