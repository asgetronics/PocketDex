import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { EvolutionNode } from '../../../core/models';

interface FlatStep {
  node: EvolutionNode;
  method?: string;
}

@Component({
  selector: 'app-evolution-chain',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './evolution-chain.component.html',
  styleUrl: './evolution-chain.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EvolutionChainComponent {
  chain = input.required<EvolutionNode>();

  flatSteps = computed(() => {
    const steps: FlatStep[] = [];
    let current: EvolutionNode | undefined = this.chain();

    while (current) {
      steps.push({ node: current, method: current.evolutionMethod ?? undefined });
      if (current.evolvesTo?.length === 1) {
        current = current.evolvesTo[0];
      } else {
        break;
      }
    }

    return steps;
  });

  branches = computed(() => {
    let current: EvolutionNode = this.chain();
    while (current.evolvesTo?.length === 1) {
      current = current.evolvesTo[0];
    }
    return current.evolvesTo?.length > 1 ? current.evolvesTo : [];
  });
}
