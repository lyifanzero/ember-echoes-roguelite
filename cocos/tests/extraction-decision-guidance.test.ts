import {
  resolveTrackedRecipeDecisionPreview,
  type TrackedRecipeProgressInput,
} from '../assets/scripts/core/run/ExpeditionCraftingPreview';
import type { ExpeditionHomeProgressSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function homeProgress(overrides: Partial<ExpeditionHomeProgressSnapshot> = {}): ExpeditionHomeProgressSnapshot {
  return {
    newlyCraftableOnExtraction: [],
    newlyCraftableOnBossVictory: [],
    bossReward: { cargoId: 'circuit-core', quantity: 1, blockedByCapacity: false },
    ...overrides,
  };
}

const ready: TrackedRecipeProgressInput = { furnitureId: 'orbit-yarn', nextMaterialGoal: null };
const readyPreview = resolveTrackedRecipeDecisionPreview(ready, homeProgress());
assert(readyPreview?.extraction.status === 'ready' && readyPreview.boss.status === 'already-ready', 'an already complete tracked recipe must say that Boss risk is unnecessary for materials');

const missingCore: TrackedRecipeProgressInput = {
  furnitureId: 'orbit-yarn',
  materialGoals: [{ cargoId: 'circuit-core', remaining: 1, routeIds: ['boss-core'] }],
  nextMaterialGoal: { cargoId: 'circuit-core', remaining: 1, routeIds: ['boss-core'] },
};
const completed = resolveTrackedRecipeDecisionPreview(missingCore, homeProgress({ newlyCraftableOnBossVictory: ['orbit-yarn'] }));
assert(completed?.extraction.status === 'missing' && completed.extraction.remaining === 1, 'immediate extraction must preserve the factual tracked material deficit');
assert(completed.boss.status === 'completed' && completed.boss.remaining === 0, 'a fitting Boss reward that makes the recipe craftable must show completion');

const blocked = resolveTrackedRecipeDecisionPreview(missingCore, homeProgress({
  bossReward: { cargoId: 'circuit-core', quantity: 0, blockedByCapacity: true },
}));
assert(blocked?.boss.status === 'blocked' && blocked.boss.remaining === 1, 'a full risk hold must never promise tracked progress from a reward that cannot fit');

const missingTwo: TrackedRecipeProgressInput = {
  furnitureId: 'relay-console',
  materialGoals: [{ cargoId: 'circuit-core', remaining: 2, routeIds: ['boss-core'] }],
  nextMaterialGoal: { cargoId: 'circuit-core', remaining: 2, routeIds: ['boss-core'] },
};
const progressed = resolveTrackedRecipeDecisionPreview(missingTwo, homeProgress());
assert(progressed?.boss.status === 'progressed' && progressed.boss.remaining === 1, 'a partial Boss reward must show the remaining deficit rather than claim completion');

const missingScrap: TrackedRecipeProgressInput = {
  furnitureId: 'salvage-cabinet',
  materialGoals: [{ cargoId: 'alloy-scrap', remaining: 1, routeIds: ['crashed-relay'] }],
  nextMaterialGoal: { cargoId: 'alloy-scrap', remaining: 1, routeIds: ['crashed-relay'] },
};
const unchanged = resolveTrackedRecipeDecisionPreview(missingScrap, homeProgress());
assert(unchanged?.boss.status === 'unchanged' && unchanged.boss.remaining === 1, 'an unrelated Boss reward must state that the current tracked deficit is unchanged');

const missingTextileAndCore: TrackedRecipeProgressInput = {
  furnitureId: 'orbit-yarn',
  materialGoals: [
    { cargoId: 'habitat-textile', remaining: 1, routeIds: ['quiet-crater', 'abandoned-greenhouse'] },
    { cargoId: 'circuit-core', remaining: 1, routeIds: ['boss-core'] },
  ],
  nextMaterialGoal: { cargoId: 'habitat-textile', remaining: 1, routeIds: ['quiet-crater', 'abandoned-greenhouse'] },
};
const laterMaterialProgress = resolveTrackedRecipeDecisionPreview(missingTextileAndCore, homeProgress());
assert(laterMaterialProgress?.boss.status === 'progressed' && laterMaterialProgress.boss.cargoId === 'circuit-core' && laterMaterialProgress.boss.remaining === 0, 'Boss reward must count when it completes a later recipe material rather than only the first listed deficit');
assert(laterMaterialProgress.boss.nextCargoId === 'habitat-textile' && laterMaterialProgress.boss.nextRemaining === 1, 'after satisfying the later core goal, the decision preview must retain the true remaining textile deficit');
assert(resolveTrackedRecipeDecisionPreview(null, homeProgress()) === null, 'no tracked recipe must remain an explicit no-guidance state');

console.log('Cocos extraction decision guidance test passed: ready, completion, partial, blocked, unrelated and later-material Boss progress are factual.');
