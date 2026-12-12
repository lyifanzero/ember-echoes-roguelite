import { resolveHomeDialogues, resolveHomePetDialogue, type HomeDialogueSource } from '../assets/scripts/core/home/HomeDialogue';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const allSources: HomeDialogueSource = {
  petId: 'cat-scout',
  reactionText: '直接回应',
  returnText: '返航问候',
  socialText: '社交对白',
  activityText: '家具闲聊',
};

assert(resolveHomePetDialogue(allSources)?.kind === 'reaction', 'direct player reaction must outrank every passive home dialogue source');
assert(resolveHomePetDialogue({ ...allSources, reactionText: null })?.kind === 'return-greeting', 'return greeting must outrank ambient social and furniture dialogue');
assert(resolveHomePetDialogue({ ...allSources, reactionText: null, returnText: null })?.kind === 'social', 'social dialogue must outrank ordinary furniture activity text');
assert(resolveHomePetDialogue({ ...allSources, reactionText: null, returnText: null, socialText: null })?.kind === 'activity', 'activity text must remain the final visible dialogue fallback');
assert(resolveHomePetDialogue({ ...allSources, reactionText: null, returnText: null, socialText: null, activityText: null }) === null, 'a silent pet must not create an empty speech bubble');

const concurrent = resolveHomeDialogues([
  { petId: 'cat-scout', reactionText: null, returnText: null, socialText: '猫社交', activityText: '猫家具' },
  { petId: 'dog-warden', reactionText: null, returnText: '犬返航', socialText: null, activityText: '犬家具' },
  { petId: 'rabbit-scavenger', reactionText: '兔回应', returnText: null, socialText: null, activityText: null },
]);
assert(concurrent.length === 3, 'three simultaneous residents must each resolve at most one visible dialogue line');
assert(concurrent.map((line) => `${line.petId}:${line.kind}:${line.text}`).join('|') === 'cat-scout:social:猫社交|dog-warden:return-greeting:犬返航|rabbit-scavenger:reaction:兔回应', 'dialogue arbitration must preserve resident order while resolving each pet through one shared priority contract');

console.log('Cocos H2 home dialogue test passed: reaction, return, social and activity text share one deterministic presentation contract.');
