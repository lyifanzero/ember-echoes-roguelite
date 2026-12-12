import type { HomePetRuntimeSnapshot } from '../contracts/snapshots';

export type HomeDialogueKind = 'reaction' | 'return-greeting' | 'social' | 'activity';

export interface HomeDialogueLine {
  petId: HomePetRuntimeSnapshot['petId'];
  kind: HomeDialogueKind;
  text: string;
}

export type HomeDialogueSource = Pick<
  HomePetRuntimeSnapshot,
  'petId' | 'reactionText' | 'returnText' | 'socialText' | 'activityText'
>;

export function resolveHomePetDialogue(pet: HomeDialogueSource): HomeDialogueLine | null {
  if (pet.reactionText) return { petId: pet.petId, kind: 'reaction', text: pet.reactionText };
  if (pet.returnText) return { petId: pet.petId, kind: 'return-greeting', text: pet.returnText };
  if (pet.socialText) return { petId: pet.petId, kind: 'social', text: pet.socialText };
  if (pet.activityText) return { petId: pet.petId, kind: 'activity', text: pet.activityText };
  return null;
}

export function resolveHomeDialogues(pets: readonly HomeDialogueSource[]): readonly HomeDialogueLine[] {
  return pets.flatMap((pet) => {
    const dialogue = resolveHomePetDialogue(pet);
    return dialogue ? [dialogue] : [];
  });
}
