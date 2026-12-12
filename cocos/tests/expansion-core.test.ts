import { AudioDirector } from '../assets/scripts/audio/AudioDirector';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { EquipmentLoadout } from '../assets/scripts/core/run/EquipmentLoadout';
import { CargoHold } from '../assets/scripts/core/run/CargoHold';
import { RouteGenerator } from '../assets/scripts/core/run/RouteGenerator';
import { parseSave } from '../assets/scripts/core/profile/SaveMigration';
import { ACTIVE_EXPEDITION, FULL_EXPEDITION_STAGES, PETS, EQUIPMENT, LOOT, FURNITURE, HOME_TROPHIES, ROUTES, findHomeTrophiesForAchievement, findHomeTrophiesForRoute } from '../assets/scripts/content/content-registry';
import { AchievementTracker } from '../assets/scripts/core/profile/AchievementTracker';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { CombatWorld } from '../assets/scripts/core/combat/CombatWorld';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

{
  assert(PETS.length === 8, 'A2 should expose eight playable pet definitions');
  assert(PETS.slice(0, 3).every((pet) => pet.advantages.length === 2 && pet.builds.length === 2), 'A1 pets should retain two advantages and two viable builds');
  assert(EQUIPMENT.filter((item) => item.category === '攻击武器' || item.category === '部署装置').length === 9, 'A2 should expose nine weapon definitions');
  assert(LOOT.length === 12 && FURNITURE.length === 9 && FULL_EXPEDITION_STAGES.length === 10, 'A2 content counts should remain explicit and bounded');
  assert(ACTIVE_EXPEDITION.stages.length === 3, 'the playable A1 expedition should stay bounded to three stages');
  assert(HOME_TROPHIES.length === 14 && HOME_TROPHIES.every((item) => item.name && item.description && item.visualVariant), 'the home collection must expose three milestones plus eleven route souvenirs as explicit player-facing content');
  assert(findHomeTrophiesForAchievement('first-extraction')[0]?.id === 'return-beacon' && findHomeTrophiesForAchievement('pet-victory')[0]?.id === 'companion-medal', 'the extraction and full-victory product branches must map to distinct achievement collectibles');
  assert(ROUTES.filter((route) => route.id !== 'boss-core').every((route) => findHomeTrophiesForRoute(route.id)[0]?.sourceId === route.id), 'every playable ordinary route must map to one factual return souvenir');
  const tracker = new AchievementTracker();
  const first = tracker.evaluate({ petId: 'cat-scout', victory: true, damageTaken: 0, weapons: ['ember-repeater'], weaponKinds: ['repeater'], eliteKilledAtLowHealth: false, difficulty: 'brutal' });
  assert(first.includes('no-damage') && first.includes('brutal-clear'), 'achievement conditions should be data-driven');
  assert(tracker.evaluate({ petId: 'cat-scout', victory: true, damageTaken: 0, weapons: ['ember-repeater'], weaponKinds: ['repeater'], eliteKilledAtLowHealth: false, difficulty: 'brutal' }).length === 0, 'achievements should be idempotent');
}

{
  const railgun = new CombatSimulation({ autoSpawn: false, equipment: ['rift-railgun'] });
  railgun.spawnEnemy('juggernaut', 240, 0);
  railgun.update(0.01, { x: 0, y: 0 });
  assert(railgun.projectileCount === 1, 'railgun should create one physical piercing projectile');
  let pierce = 0;
  railgun.visitProjectiles((projectile) => { pierce = projectile.pierceRemaining; });
  assert(pierce > 0, 'railgun projectile should carry a bounded pierce budget');

  const shotgun = new CombatSimulation({ autoSpawn: false, equipment: ['slag-shotgun'] });
  shotgun.spawnEnemy('scavenger', 200, 0);
  shotgun.update(0.01, { x: 0, y: 0 });
  assert(shotgun.projectileCount === 5, 'shotgun should emit a bounded spread of physical pellets');

  const sprayer = new CombatSimulation({ autoSpawn: false, equipment: ['forge-sprayer'] });
  sprayer.spawnEnemy('scavenger', 100, 0);
  sprayer.spawnEnemy('scavenger', 120, 20);
  sprayer.update(0.6, { x: 0, y: 0 });
  assert(sprayer.stats.damageDealt > 0, 'sprayer should deal cone damage without projectile drift');

  const arc = new CombatSimulation({ autoSpawn: false, equipment: ['arc-coil'] });
  arc.spawnEnemy('scavenger', 100, 0);
  arc.spawnEnemy('scavenger', 125, 0);
  arc.update(0.01, { x: 0, y: 0 });
  assert(arc.stats.damageDealt > 18, 'arc coil should chain through nearby targets with falloff');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 19, equipment: ['crystal-shield'] });
  const ranger = simulation.spawnEnemy('ranger', 260, 0);
  const support = simulation.spawnEnemy('support', -260, 0);
  const juggernaut = simulation.spawnEnemy('juggernaut', 180, 160);
  const elite = simulation.spawnEnemy('elite', 100, -100);
  const boss = simulation.spawnEnemy('boss', 240, -160);
  assert(ranger && support && juggernaut && elite && boss, 'expanded enemy pool should spawn all configured archetypes');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(ranger.phase === 'ranged', 'ranger should keep a ranged behavior phase');
  assert(support.phase === 'support', 'support enemy should expose a support phase');
  assert(juggernaut.phase === 'approach', 'juggernaut should retain slow approach behavior');
  assert(elite.phase === 'windup', 'elite should combine a readable charge telegraph');
  assert(boss.phase === 'phase-one', 'boss should expose an explicit first phase');
  for (let frame = 0; frame < 180; frame++) simulation.update(1 / 60, { x: 0, y: 0 });
  const snapshot = simulation.snapshot();
  assert(snapshot.projectiles.some((projectile) => projectile.faction === 'enemy') || simulation.consumeEvents().some((event) => event.type === 'shot' && event.faction === 'enemy'), 'enemy projectiles must retain an enemy faction');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 23, enemyHealthMultiplier: 0.01 });
  const elite = simulation.spawnEnemy('elite', 80, 0);
  const boss = simulation.spawnEnemy('boss', 120, 0);
  assert(elite && boss, 'elite and boss should be addressable through the simulation facade');
  assert(simulation.damageEnemy(elite.id, 9999), 'elite should accept lethal damage');
  simulation.damageEnemy(boss.id, 8);
  simulation.update(0.01, { x: 0, y: 0 });
  const events = simulation.consumeEvents();
  assert(events.filter((event) => event.type === 'elite-killed').length === 1, 'elite loot event should be emitted exactly once');
  assert(events.some((event) => event.type === 'boss-phase-changed'), 'boss should emit a phase change event when its threshold is crossed');
}

{
  const base = new CombatSimulation({ autoSpawn: false, seed: 91, equipment: ['ember-repeater'] });
  const progressed = new CombatSimulation({
    autoSpawn: false,
    seed: 91,
    equipment: ['ember-repeater'],
    equipmentProgression: { 'ember-repeater': { level: 5, specialization: 'a', overclocked: true } },
  });
  assert(progressed.sampleRepeaterDamage() > base.sampleRepeaterDamage(), 'weapon progression must change combat output after level one');
  base.spawnEnemy('juggernaut', 180, 0);
  progressed.spawnEnemy('juggernaut', 180, 0);
  base.update(1, { x: 0, y: 0 });
  progressed.update(1, { x: 0, y: 0 });
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, seed: 101, maxHp: 100, equipment: ['ember-repeater'] });
  const enemy = simulation.spawnEnemy('elite', 0, 0);
  assert(enemy, 'elite should be available for drop collection');
  assert(simulation.damageEnemy(enemy.id, 9999), 'lethal elite damage should create one reward drop');
  const drops = simulation.snapshot().drops;
  assert(drops.length === 2 && drops.some((drop) => drop.kind === 'equipment-chest') && drops.some((drop) => drop.kind === 'sealed-cargo'), 'elite death should create separate equipment and sealed cargo drops');
  const equipmentDrop = drops.find((drop) => drop.kind === 'equipment-chest');
  assert(equipmentDrop && simulation.collectDrop(equipmentDrop.id)?.kind === 'equipment-chest', 'nearby equipment drops should be collectable through the simulation facade');
}

{
  const world = new CombatWorld({ autoSpawn: false, seed: 102, maxHp: 100 });
  const healing = world.spawnDrop('healing', world.player.x, world.player.y, 18);
  assert(healing, 'healing preservation fixture should create one nearby recovery drop');
  assert(world.collectDrop(healing.id) === null && world.drops.length === 1, 'full-health auto collection must leave recovery on the battlefield instead of consuming it for zero healing');
  world.damagePlayer(30);
  const collected = world.collectDrop(healing.id);
  assert(collected?.kind === 'healing' && world.snapshot().drops.length === 0, 'the same recovery drop should become collectable after the player takes damage');
  assert(world.healPlayer(collected.amount) > 0 && world.player.hp > 70, 'collecting preserved recovery should restore real health');
}

{
  const rabbit = new CombatSimulation({ autoSpawn: false, petId: 'rabbit-scavenger' });
  rabbit.update(1, { x: 1, y: 0 });
  assert(rabbit.snapshot().player.petRuleMeter > 0, 'rabbit movement should accumulate a visible rhythm meter');
  rabbit.damageEnemy(999, 1);
  rabbit.player.hp = 50;
  rabbit.update(0.01, { x: 0, y: 0 });
  rabbit.player.hp = 50;
  rabbit.consumeEvents();
  const rabbitEnemy = rabbit.spawnEnemy('scavenger', 0, 0);
  if (rabbitEnemy) rabbit.damageEnemy(rabbitEnemy.id, 1, 'ember-repeater', 0);
  assert(rabbit.snapshot().player.petRuleMeter >= 0, 'rabbit rule state should remain bounded after combat');

  const dog = new CombatSimulation({ autoSpawn: false, petId: 'dog-warden', equipment: ['sentry-node'] });
  dog.spawnEnemy('scavenger', 100, 0);
  dog.update(13, { x: 0, y: 0 });
  assert(dog.snapshot().player.repairEnergy >= 0 && dog.snapshot().player.repairEnergy <= 100, 'dog repair energy should be bounded and visible');

  const cat = new CombatSimulation({ autoSpawn: false, petId: 'cat-scout', equipment: ['ember-repeater'] });
  cat.spawnEnemy('juggernaut', 260, 0);
  for (let frame = 0; frame < 30; frame++) cat.update(0.05, { x: 0, y: 0 });
  assert(cat.snapshot().player.petRuleMeter > 0, 'cat should expose a persistent target lock meter');
}

{
  const loadout = new EquipmentLoadout();
  assert(loadout.acquire('ember-repeater') === 'added', 'first attack should occupy a slot');
  assert(loadout.acquire('ember-repeater') === 'added', 'attack duplicates may occupy separate slots');
  assert(loadout.acquire('crystal-shield') === 'added', 'defense module should occupy a shared slot');
  assert(loadout.acquire('crystal-shield') === 'merged', 'duplicate defense should merge instead of occupying a second slot');
  const instance = loadout.instances.find((item) => item?.equipmentId === 'crystal-shield');
  assert(instance && instance.level === 2, 'merged defense should advance one level');
  loadout.merge(instance.instanceId);
  assert(loadout.merge(instance.instanceId) === 'requires-specialization', 'level-three progression should require a specialization choice');
  assert(loadout.chooseSpecialization(instance.instanceId, 'a'), 'level-three specialization should be selectable once');
  assert(!loadout.chooseSpecialization(instance.instanceId, 'b'), 'specializations must be mutually exclusive');
  assert(loadout.merge(instance.instanceId) === 'merged', 'selected specialization should allow further progression');
  loadout.acquire('twin-arc');
  loadout.acquire('pulse-coil');
  loadout.acquire('sentry-node');
  const fullPreview = loadout.previewAcquire('rift-railgun');
  assert(fullPreview.outcome === 'full', 'a new attack should preview explicit replacement when all six slots are occupied');
  assert(!loadout.replace(0, 'crystal-shield'), 'replacement must preserve defense and deployment uniqueness');
}

{
  const cargo = new CargoHold(3, 1);
  assert(cargo.add('recovered-parts') === 'added', 'cargo should accept a common item');
  assert(cargo.add('recovered-parts') === 'stacked', 'stackable cargo should merge');
  assert(cargo.add('display-relic') === 'full', 'two-slot relic should respect capacity');
  const secureCargo = new CargoHold(3, 1);
  secureCargo.add('recovered-parts');
  assert(secureCargo.secureCurrentItem(0), 'one item should fit the secure slot');
  secureCargo.add('blueprint-chip');
  const retained = secureCargo.onDefeat();
  assert(retained.length === 1 && retained[0].secure, 'defeat should retain secure cargo only');
  const stackedCargo = new CargoHold(3, 1);
  stackedCargo.add('recovered-parts');
  stackedCargo.add('recovered-parts');
  assert(stackedCargo.secureCurrentItem(0), 'safety slot should protect one unit from a stack');
  const stackedSnapshot = stackedCargo.snapshot();
  assert(stackedSnapshot.items.some((item) => item.secure && item.quantity === 1), 'protected stack unit should become an explicit secure item');
  assert(stackedSnapshot.items.some((item) => !item.secure && item.quantity === 1), 'unprotected stack remainder should stay at risk');
}

{
  const first = new RouteGenerator(77).generate();
  const second = new RouteGenerator(77).generate();
  assert(JSON.stringify(first) === JSON.stringify(second), 'route generation should be fixed-seed reproducible');
  assert(first.length === 3 && first[1].canExtract && first[2].boss, 'A1 routes should expose the stage-two checkpoint and stage-three Boss');
}

{
  const choices = new RouteGenerator(0x4a31).choicesForStage(2);
  const dangerScores = choices.map((route) => route.enemyHealthMultiplier * route.enemySpeedMultiplier * route.spawnRateMultiplier);
  assert(choices.length === 3 && new Set(choices.map((route) => route.id)).size === 3, 'route choice must offer three distinct regions');
  assert(dangerScores.some((score) => score <= 0.96), 'every three-card route choice must contain a genuinely low-pressure option');
  assert(dangerScores.some((score) => score > 0.96 && score <= 1.12), 'every three-card route choice must contain a medium-pressure option');
  assert(dangerScores.some((score) => score > 1.12), 'every three-card route choice must contain a high-pressure option');
}

{
  const migrated = parseSave(JSON.stringify({ version: 1, profile: { cargoStored: 2, placedFurniture: [] }, settings: { audioEnabled: true }, activeRun: { cargoCount: 99 } }));
  assert(migrated.version === 8, 'old save should migrate to the current version');
  assert(migrated.profile.runsStarted === 0, 'old saves should receive a safe run sequence default');
  assert(migrated.profile.homeResidentPetId === undefined, 'old saves without a resident field should leave safe default selection to ProfileState');
  assert(!Object.prototype.hasOwnProperty.call(migrated, 'activeRun'), 'permanent saves must exclude active runs');
  assert(parseSave('{broken').profile.cargoStored === 0, 'corrupt saves should fall back safely');
}

{
  const profile = new ProfileState();
  assert(!profile.placeFurniture('memorial-lamp', 'habitat-slot-1'), 'unowned furniture must not be placeable from cargo count alone');
  assert(profile.unlockFurniture('memorial-lamp'), 'successful extraction should be able to unlock the first furniture');
  assert(profile.placeFurniture('memorial-lamp', 'habitat-slot-1'), 'owned furniture should be placeable');
  const firstSeed = profile.allocateRunSeed();
  const secondSeed = profile.allocateRunSeed();
  assert(firstSeed !== secondSeed, 'consecutive expeditions should receive different deterministic run seeds');
  const restored = new ProfileState(profile.toSave());
  assert(restored.snapshot().ownedFurniture.includes('memorial-lamp'), 'owned furniture should survive save and reload');
  assert(restored.snapshot().runsStarted === 2, 'run sequence should survive save and reload');
}

{
  const audio = new AudioDirector();
  assert(audio.request('combat.weapon-shot'), 'first cue should play');
  assert(!audio.request('combat.weapon-shot'), 'high-frequency cue should be throttled');
  audio.update(0.1);
  assert(audio.request('combat.weapon-shot'), 'cue should be reusable after its cooldown');
  audio.setMuted(true);
  assert(!audio.request('combat.player-hit'), 'mute should suppress all buses');
}

console.log('Cocos expansion core test passed: enemy factions, equipment progression, cargo, routes, saves and audio.');
