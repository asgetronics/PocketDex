import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PokemonDetail, EvolutionChain, EvolutionNode, PokemonType } from '../../../core/models';
import { LlmService, ChatMessage } from '../../../core/services/llm.service';
import { TypeService } from '../../../core/services/type.service';
import { LanguageService } from '../../../core/services/language.service';
import { MAIN_TYPE_NAMES } from '../../../core/services/poke-api.helpers';
import { MarkdownPipe } from '../../../shared/pipes/markdown.pipe';
import { environment } from '../../../../environments/environment';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * Chat multi-turno "Consulta al Profesor", fundamentado (grounded) en los datos ya cargados
 * del Pokémon de la ficha. Construye un system prompt con stats, habilidades, flavor text,
 * matchups de tipo y evolución, y reenvía el historial en cada turno para mantener contexto.
 */
@Component({
  selector: 'app-professor-chat',
  standalone: true,
  imports: [FormsModule, TranslatePipe, MarkdownPipe],
  templateUrl: './professor-chat.component.html',
  styleUrl: './professor-chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfessorChatComponent {
  private llm = inject(LlmService);
  private typeService = inject(TypeService);
  private lang = inject(LanguageService);
  private translate = inject(TranslateService);

  pokemon = input.required<PokemonDetail>();
  evolution = input<EvolutionChain | null>(null);

  protected readonly turns = signal<ChatTurn[]>([]);
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected draft = '';

  constructor() {
    // Precargamos la matriz de efectividades para poder resumir los matchups en el grounding.
    this.typeService.getEffectiveness().subscribe({ error: () => { /* opcional */ } });
  }

  protected send(): void {
    const text = this.draft.trim();
    if (!text || this.pending()) return;
    this.draft = '';
    this.error.set(null);
    this.turns.update(t => [...t, { role: 'user', text }]);
    this.pending.set(true);

    const messages: ChatMessage[] = [
      { role: 'system', content: this.buildGrounding() },
      ...this.turns().map(t => ({ role: t.role, content: t.text } as ChatMessage))
    ];

    this.llm.chat(messages, { temperature: 0.5 }).subscribe({
      next: answer => {
        this.turns.update(t => [...t, { role: 'assistant', text: answer.trim() }]);
        this.pending.set(false);
      },
      error: () => {
        this.pending.set(false);
        this.error.set(this.translate.instant('professorChat.error'));
      }
    });
  }

  // ---- Construcción del contexto (grounding) ----

  private buildGrounding(): string {
    const p = this.pokemon();
    const language = this.lang.current() === 'es' ? 'Spanish (español)' : 'English';
    const lines: string[] = [
      environment.prompts.professorSystem.replace(/\{language\}/g, language),
      '',
      'Pokémon data:',
      `- Name: ${p.name} (National #${p.number})`,
      `- Types: ${p.types.map(t => t.nameEn).join(', ')}`,
      `- Base stats: HP ${p.stats.hp}, Attack ${p.stats.attack}, Defense ${p.stats.defense}, Sp. Atk ${p.stats.specialAttack}, Sp. Def ${p.stats.specialDefense}, Speed ${p.stats.speed} (total ${p.stats.total})`,
      `- Height: ${p.height / 10} m, Weight: ${p.weight / 10} kg`
    ];

    if (p.abilityDetails?.length) {
      lines.push(`- Abilities: ${p.abilityDetails.map(a => `${a.name}${a.isHidden ? ' (hidden)' : ''}: ${a.description}`).join(' | ')}`);
    } else if (p.abilities?.length) {
      lines.push(`- Abilities: ${p.abilities.join(', ')}`);
    }
    if (p.description) lines.push(`- Pokédex entry: ${p.description}`);

    const matchups = this.buildMatchups(p.types);
    if (matchups) lines.push(`- Type matchups (defending): ${matchups}`);

    const evo = this.buildEvolution(this.evolution());
    if (evo) lines.push(`- Evolution line: ${evo}`);

    lines.push('');
    lines.push(environment.prompts.professorLanguageReminder.replace(/\{language\}/g, language));

    return lines.join('\n');
  }

  private buildMatchups(types: PokemonType[]): string | null {
    const defenders = types.map(t => t.nameEn);
    const weak: string[] = [];
    const resist: string[] = [];
    const immune: string[] = [];
    for (const atk of MAIN_TYPE_NAMES) {
      const m = this.typeService.effectivenessMultiplier(atk, defenders);
      if (m === 0) immune.push(atk);
      else if (m > 1) weak.push(`${atk} (x${m})`);
      else if (m < 1) resist.push(`${atk} (x${m})`);
    }
    const parts: string[] = [];
    if (weak.length) parts.push(`weak to ${weak.join(', ')}`);
    if (resist.length) parts.push(`resists ${resist.join(', ')}`);
    if (immune.length) parts.push(`immune to ${immune.join(', ')}`);
    return parts.length ? parts.join('; ') : null;
  }

  private buildEvolution(chain: EvolutionChain | null): string | null {
    if (!chain) return null;
    const names: string[] = [];
    const walk = (node: EvolutionNode) => {
      names.push(node.name);
      (node.evolvesTo ?? []).forEach(walk);
    };
    walk(chain);
    return names.length > 1 ? names.join(' → ') : null;
  }
}
