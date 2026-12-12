import { ROUTES } from '../assets/scripts/content/content-registry';
import { resolveRouteSceneProfile } from '../assets/scripts/core/combat/RouteSceneReadability';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profiles = ROUTES.map((route) => ({ route, profile: resolveRouteSceneProfile(route) }));
assert(profiles.length === 12, 'every current route including the Boss core must have a scene profile');
assert(new Set(profiles.map(({ profile }) => profile.theme)).size === profiles.length, 'every route must own a distinct scene theme rather than sharing one generic arena skin');
assert(new Set(profiles.map(({ profile }) => profile.patternLabel)).size === profiles.length, 'scene pattern labels must remain unique and reviewable');

for (const { route, profile } of profiles) {
  assert(profile.decorativeOnly && !profile.affectsCollision, `${route.id} scene motifs must remain honest background decoration without hidden collision`);
  assert(profile.primitives.length >= 7, `${route.id} must provide enough motifs to be recognizable beyond a color tint`);
  const contrast = Math.hypot(
    profile.accentColor[0] - profile.baseColor[0],
    profile.accentColor[1] - profile.baseColor[1],
    profile.accentColor[2] - profile.baseColor[2],
  );
  assert(contrast >= 95, `${route.id} accent must remain readable against its floor color`);
  for (const primitive of profile.primitives) {
    if (primitive.kind === 'line') {
      assert(Math.abs(primitive.x1) <= 480 && Math.abs(primitive.x2) <= 480 && Math.abs(primitive.y1) <= 270 && Math.abs(primitive.y2) <= 270, `${route.id} line motif must stay inside the arena`);
      assert(primitive.width <= 3, `${route.id} decorative lines must remain thinner than combat telegraphs`);
    } else if (primitive.kind === 'ring') {
      assert(Math.abs(primitive.x) + primitive.radius <= 480 && Math.abs(primitive.y) + primitive.radius <= 270, `${route.id} ring motif must stay inside the arena`);
      assert(primitive.width <= 3, `${route.id} decorative rings must remain thinner than combat telegraphs`);
    } else {
      assert(primitive.x >= -480 && primitive.x + primitive.width <= 480 && primitive.y >= -270 && primitive.y + primitive.height <= 270, `${route.id} bay motif must stay inside the arena`);
      assert(primitive.strokeWidth <= 3, `${route.id} decorative bays must remain thinner than combat telegraphs`);
    }
  }
}

const boss = profiles.find(({ route }) => route.id === 'boss-core')?.profile;
assert(boss?.theme === 'boss-concentric', 'Boss route must use its dedicated centered arena language');
const bossRings = boss.primitives.filter((primitive) => primitive.kind === 'ring');
assert(bossRings.length >= 4 && bossRings.every((primitive) => primitive.kind === 'ring' && primitive.x === 0 && primitive.y === 0), 'Boss arena must focus its background rings on the actual encounter center');

const regularSignatures = profiles
  .filter(({ route }) => route.id !== 'boss-core')
  .map(({ profile }) => profile.primitives.map((primitive) => primitive.kind).join(','));
assert(new Set(regularSignatures).size >= 7, 'regular routes must vary geometry, not only palette and labels');

console.log('Cocos route scene readability test passed: twelve honest visual identities, bounded motifs, telegraph-safe strokes and centered Boss focus are explicit.');
