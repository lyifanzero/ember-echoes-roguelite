import type { HomePetAnimationClipDefinition, HomePetAnimationSetDefinition } from '../core/contracts/content-schema';
import type { PetId } from '../core/contracts/ids';

const BASE_CLIPS: readonly HomePetAnimationClipDefinition[] = Object.freeze([
  { state: 'idle', frameCount: 6, framesPerSecond: 3, playback: 'loop', directionMode: 'three-row-mirror' },
  { state: 'walk', frameCount: 8, framesPerSecond: 8, playback: 'loop', directionMode: 'three-row-mirror' },
  { state: 'sleep', frameCount: 6, framesPerSecond: 2, playback: 'loop', directionMode: 'none' },
  { state: 'observe', frameCount: 4, framesPerSecond: 2, playback: 'loop', directionMode: 'three-row-mirror' },
  { state: 'play', frameCount: 8, framesPerSecond: 6, playback: 'loop', directionMode: 'three-row-mirror' },
  { state: 'listen', frameCount: 6, framesPerSecond: 4, playback: 'loop', directionMode: 'three-row-mirror' },
  { state: 'react', frameCount: 6, framesPerSecond: 8, playback: 'once', directionMode: 'three-row-mirror' },
] as const);

export const HOME_PET_ANIMATIONS: readonly HomePetAnimationSetDefinition[] = Object.freeze([
  createSet('cat-scout', 8, 1),
  createSet('dog-warden', 7, 1.06),
  createSet('rabbit-scavenger', 10, 0.96),
]);

export function findHomePetAnimation(petId: PetId): HomePetAnimationSetDefinition {
  return HOME_PET_ANIMATIONS.find((set) => set.petId === petId) ?? createSet(petId, 8, 1);
}

function createSet(petId: PetId, walkFps: number, renderScale: number): HomePetAnimationSetDefinition {
  return Object.freeze({
    petId,
    source: 'procedural-placeholder' as const,
    atlasKey: `home/pets/${petId}/atlas`,
    frameWidth: 96,
    frameHeight: 96,
    anchorX: 0.5,
    anchorY: 0.18,
    renderScale,
    clips: Object.freeze(BASE_CLIPS.map((clip) => clip.state === 'walk' ? { ...clip, framesPerSecond: walkFps } : { ...clip })),
  });
}
