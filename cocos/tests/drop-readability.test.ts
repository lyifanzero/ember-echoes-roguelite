import { CombatWorld } from '../assets/scripts/core/combat/CombatWorld';
import { resolveDropPresentation, resolvePickupGuidance } from '../assets/scripts/core/combat/DropReadability';
import type { DropKind } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const kinds: DropKind[] = ['experience', 'healing', 'equipment-chest', 'sealed-cargo'];
const presentations = kinds.map(resolveDropPresentation);
assert(new Set(presentations.map((item) => item.shape)).size === 4, 'all four drop kinds must have distinct silhouettes');
assert(new Set(presentations.map((item) => item.label)).size === 4, 'all four drop kinds must have distinct player-facing labels');
assert(presentations.every((item) => item.pickupDurationSeconds > 0), 'every drop kind must define a visible pickup duration');
assert(resolveDropPresentation('equipment-chest').colorToken !== resolveDropPresentation('sealed-cargo').colorToken, 'equipment and cargo rewards must not share a color language');
assert(resolveDropPresentation('equipment-chest').highValue && resolveDropPresentation('sealed-cargo').highValue, 'both elite rewards must be marked as high value');
assert(resolveDropPresentation('equipment-chest').pickupDurationSeconds > resolveDropPresentation('experience').pickupDurationSeconds, 'high-value pickup feedback must remain visible longer than ordinary experience');
assert(resolveDropPresentation('experience').pickupAudioCueId === 'combat.pickup', 'ordinary experience must use the lightweight pickup cue');
assert(resolveDropPresentation('healing').pickupAudioCueId === 'combat.heal', 'recovery must use the healing confirmation cue');
assert(resolveDropPresentation('equipment-chest').pickupAudioCueId === 'combat.loot' && resolveDropPresentation('sealed-cargo').pickupAudioCueId === 'combat.loot', 'both high-value rewards must use the loot confirmation cue');

{
  const world = new CombatWorld({ autoSpawn: false, seed: 0xd101, maxHp: 100, durationSeconds: 60 });
  world.player.hp = 40;
  const healing = world.spawnDrop('healing', 160, 0, 18);
  world.spawnDrop('sealed-cargo', 30, 0, 0);
  assert(healing, 'low-health guidance fixture must create recovery');
  const guidance = resolvePickupGuidance(world.snapshot());
  assert(guidance?.dropId === healing.id && guidance.kind === 'healing', 'critical recovery should outrank a closer non-urgent high-value reward');
  assert(guidance.detail.includes('生命偏低'), 'recovery guidance must explain why it is prioritized');
}

{
  const world = new CombatWorld({ autoSpawn: false, seed: 0xd102, maxHp: 100, durationSeconds: 60 });
  world.spawnDrop('experience', 10, 0, 5);
  const cargo = world.spawnDrop('sealed-cargo', 90, 0, 0);
  assert(cargo, 'high-value guidance fixture must create sealed cargo');
  const guidance = resolvePickupGuidance(world.snapshot());
  assert(guidance?.dropId === cargo.id && guidance.label === '密封货物', 'ordinary experience must not obscure a farther high-value reward');
  assert(!guidance.urgent && guidance.detail.includes('高价值掉落'), 'safe high-value reward should use the normal pickup message');
}

{
  const world = new CombatWorld({ autoSpawn: false, seed: 0xd103, maxHp: 100, durationSeconds: 60 });
  world.player.hp = 40;
  const healing = world.spawnDrop('healing', 20, 0, 18);
  const chest = world.spawnDrop('equipment-chest', 120, 0, 0);
  assert(healing && chest, 'deadline guidance fixture must create recovery and equipment rewards');
  chest.remainingLife = 6;
  const guidance = resolvePickupGuidance(world.snapshot());
  assert(guidance?.dropId === chest.id && guidance.urgent, 'an elite reward about to be lost at stage end must outrank non-urgent recovery');
  assert(guidance.secondsUntilLost === 6 && guidance.detail.includes('6 秒后失去'), 'deadline guidance must use the earlier drop or stage deadline');
}

{
  const world = new CombatWorld({ autoSpawn: false, seed: 0xd104, maxHp: 100, durationSeconds: 60 });
  world.spawnDrop('experience', 10, 0, 5);
  assert(resolvePickupGuidance(world.snapshot()) === null, 'ordinary experience alone should not create noisy pickup guidance');
}

console.log('Cocos drop readability test passed: four silhouettes, value-weighted pickup feedback, low-health priority and stage-loss urgency are deterministic.');
