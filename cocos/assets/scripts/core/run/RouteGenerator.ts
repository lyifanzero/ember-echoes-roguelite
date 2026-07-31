import { ROUTES, STAGES } from '../../content/content-registry';
import { SeededRandom } from '../math';
import type { RouteId } from '../contracts/ids';
import type { RouteDefinition, StageDefinition } from '../contracts/content-schema';

export interface RouteOption extends RouteDefinition {
  stage: number;
  canExtract: boolean;
  boss: boolean;
}

export class RouteGenerator {
  private readonly random: SeededRandom;

  public constructor(seed: number) {
    this.random = new SeededRandom(seed);
  }

  public generate(stageCount = 10): readonly RouteOption[] {
    const result: RouteOption[] = [];
    let previousEcology = '';
    let previousRule = '';
    let repeatedEcology = 0;
    let repeatedRule = 0;
    for (let stage = 1; stage <= stageCount; stage++) {
      const contract = STAGES.find((item) => item.stage === stage) ?? STAGES[STAGES.length - 1];
      const option = this.chooseRoute(contract, previousEcology, previousRule, repeatedEcology, repeatedRule);
      result.push(option);
      if (option.ecology === previousEcology) repeatedEcology += 1;
      else repeatedEcology = 1;
      if (option.rule === previousRule) repeatedRule += 1;
      else repeatedRule = 1;
      previousEcology = option.ecology ?? '';
      previousRule = option.rule ?? '';
    }
    return result;
  }

  public choicesForStage(stage: number, count = 3): readonly RouteOption[] {
    const contract = STAGES.find((item) => item.stage === stage) ?? STAGES[STAGES.length - 1];
    if (contract.boss) return [this.toOption(contract, ROUTES.find((route) => route.id === 'boss-core') ?? ROUTES[0])];
    const choices: RouteOption[] = [];
    const used = new Set<RouteId>();
    while (choices.length < count && used.size < ROUTES.length) {
      const index = Math.floor(this.random.next() * ROUTES.length);
      const route = ROUTES[index] ?? ROUTES[0];
      if (route.id === 'boss-core' || used.has(route.id)) continue;
      used.add(route.id);
      choices.push(this.toOption(contract, route));
    }
    return choices;
  }

  private chooseRoute(contract: StageDefinition, previousEcology: string, previousRule: string, repeatedEcology: number, repeatedRule: number): RouteOption {
    const choices = ROUTES.filter((route) => {
      if (contract.boss) return route.id === 'boss-core';
      if (route.id === 'boss-core') return false;
      if (repeatedEcology >= 2 && route.ecology === previousEcology) return false;
      if (repeatedRule >= 2 && route.rule === previousRule) return false;
      return true;
    });
    const route = choices[Math.floor(this.random.next() * Math.max(1, choices.length))] ?? ROUTES[0];
    return this.toOption(contract, route);
  }

  private toOption(contract: StageDefinition, route: RouteDefinition): RouteOption {
    return {
      ...route,
      stage: contract.stage,
      canExtract: contract.canExtract,
      boss: contract.boss,
      enemyHealthMultiplier: route.enemyHealthMultiplier,
      enemySpeedMultiplier: route.enemySpeedMultiplier,
      spawnRateMultiplier: route.spawnRateMultiplier,
    };
  }
}
