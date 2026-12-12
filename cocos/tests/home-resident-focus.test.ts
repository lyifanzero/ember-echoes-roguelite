import { resolveNextHomeResidentPetId } from '../assets/scripts/core/home/HomeResidentFocus';
import type { PetId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const visibleResidents: readonly PetId[] = ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
assert(resolveNextHomeResidentPetId(visibleResidents, 'cat-scout') === 'dog-warden', 'focus must advance in visible room order');
assert(resolveNextHomeResidentPetId(visibleResidents, 'dog-warden') === 'rabbit-scavenger', 'focus must reach the third visible resident');
assert(resolveNextHomeResidentPetId(visibleResidents, 'rabbit-scavenger') === 'cat-scout', 'focus must wrap back to the first visible resident');

const withUnlockedOffscreenPet: readonly PetId[] = ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
assert(resolveNextHomeResidentPetId(withUnlockedOffscreenPet, 'cat-scout') !== 'fox-scholar', 'focus cycling must never inject an unlocked pet that is absent from the room');
assert(resolveNextHomeResidentPetId(['cat-scout'], 'cat-scout') === null, 'a single visible resident must disable focus cycling');
assert(resolveNextHomeResidentPetId(['cat-scout', 'cat-scout'], 'cat-scout') === null, 'duplicate snapshot ids must not create a false second focus target');
assert(resolveNextHomeResidentPetId(visibleResidents, 'fox-scholar') === 'cat-scout', 'a stale focus must recover to the first visible resident');

console.log('Cocos H2 resident focus test passed: visible-only cycling, wraparound and stale-focus recovery.');
