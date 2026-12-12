import { ENEMIES } from '../assets/scripts/content/enemies';
import { resolveEnemyPresentation } from '../assets/scripts/core/combat/EnemyReadability';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const presentations = ENEMIES.map((enemy) => resolveEnemyPresentation(enemy.id));
assert(presentations.length === 7, 'the current combat roster must expose all seven enemy visual contracts');
assert(new Set(presentations.map((item) => item.silhouette)).size === presentations.length, 'every enemy role must have a unique silhouette before color or detail');
assert(new Set(presentations.map((item) => item.label)).size === presentations.length, 'every enemy role must have a distinct player-facing name');
for (const enemy of ENEMIES) {
  const presentation = resolveEnemyPresentation(enemy.id);
  assert(presentation.role === enemy.behavior, `${enemy.id} visual role must match its authoritative behavior definition`);
  assert(presentation.cue.length >= 8, `${enemy.id} must explain the movement or attack expectation behind its silhouette`);
}
assert(resolveEnemyPresentation('elite').hierarchy === 'elite' && resolveEnemyPresentation('elite').silhouette !== resolveEnemyPresentation('charger').silhouette, 'elite must add a distinct structural tier rather than scaling the charger diamond');
assert(resolveEnemyPresentation('boss').hierarchy === 'boss' && resolveEnemyPresentation('boss').silhouette === 'boss-multi-core', 'Boss must reserve a multi-part silhouette unavailable to normal enemies');

console.log('Cocos enemy readability test passed: seven behavior-aligned silhouettes, distinct elite structure and Boss hierarchy are explicit.');
