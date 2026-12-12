import type { HomePetAnimationClipDefinition, HomePetAnimationSetDefinition, HomePetAnimationState } from '../contracts/content-schema';
import type { PetFacing, PetHomeState } from './PetHomeAgent';

export type HomePetSpriteDirection = 'side' | 'up' | 'down' | 'neutral';

export interface HomePetAnimationPose {
  requestedState: PetHomeState;
  resolvedState: HomePetAnimationState;
  frameIndex: number;
  frameCount: number;
  spriteFrameKey: string;
  direction: HomePetSpriteDirection;
  flipX: boolean;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  lean: number;
  pulse: number;
  eyesClosed: boolean;
}

export function listHomePetSpriteFrameKeys(set: HomePetAnimationSetDefinition): readonly string[] {
  const keys: string[] = [];
  for (const clip of set.clips) {
    const directions: readonly HomePetSpriteDirection[] = clip.directionMode === 'none'
      ? ['neutral']
      : ['down', 'up', 'side'];
    for (const direction of directions) {
      for (let frameIndex = 0; frameIndex < clip.frameCount; frameIndex++) {
        keys.push(homePetSpriteFrameKey(set, clip.state, direction, frameIndex));
      }
    }
  }
  return keys;
}

export function resolveHomePetAnimation(
  set: HomePetAnimationSetDefinition,
  state: PetHomeState,
  facing: PetFacing,
  stateProgress: number,
  stateElapsedSeconds: number,
): HomePetAnimationPose {
  const clip = resolveClip(set, state);
  const progress = clamp01(stateProgress);
  const time = Math.max(0, stateElapsedSeconds);
  const frameIndex = clip.playback === 'once'
    ? Math.min(clip.frameCount - 1, Math.floor(progress * clip.frameCount))
    : Math.floor(time * clip.framesPerSecond) % clip.frameCount;
  const direction = resolveDirection(clip, facing);
  const flipX = direction === 'side' && facing === 'left';
  const cycle = clip.frameCount <= 1 ? 0 : frameIndex / clip.frameCount;
  const wave = Math.sin(cycle * Math.PI * 2);
  const motion = resolveMotion(clip.state, progress, wave, set.renderScale);
  return {
    requestedState: state,
    resolvedState: clip.state,
    frameIndex,
    frameCount: clip.frameCount,
    spriteFrameKey: homePetSpriteFrameKey(set, clip.state, direction, frameIndex),
    direction,
    flipX,
    ...motion,
  };
}

export function homePetSpriteFrameKey(
  set: HomePetAnimationSetDefinition,
  state: HomePetAnimationState,
  direction: HomePetSpriteDirection,
  frameIndex: number,
): string {
  return `${set.atlasKey}/${state}/${direction}/frame-${String(Math.max(0, Math.floor(frameIndex))).padStart(2, '0')}`;
}

function resolveClip(set: HomePetAnimationSetDefinition, requested: PetHomeState): HomePetAnimationClipDefinition {
  const state: HomePetAnimationState = requested;
  return set.clips.find((clip) => clip.state === state)
    ?? (state === 'play' || state === 'listen' ? set.clips.find((clip) => clip.state === 'observe') : undefined)
    ?? set.clips.find((clip) => clip.state === 'idle')
    ?? { state: 'idle', frameCount: 1, framesPerSecond: 1, playback: 'loop', directionMode: 'none' };
}

function resolveDirection(clip: HomePetAnimationClipDefinition, facing: PetFacing): HomePetSpriteDirection {
  if (clip.directionMode === 'none') return 'neutral';
  if (facing === 'up' || facing === 'down') return facing;
  return 'side';
}

function resolveMotion(
  state: HomePetAnimationState,
  progress: number,
  wave: number,
  renderScale: number,
): Pick<HomePetAnimationPose, 'offsetY' | 'scaleX' | 'scaleY' | 'lean' | 'pulse' | 'eyesClosed'> {
  if (state === 'walk') return {
    offsetY: Math.abs(wave) * 3,
    scaleX: renderScale * (1 + Math.abs(wave) * 0.05),
    scaleY: renderScale * (1 - Math.abs(wave) * 0.04),
    lean: wave * 0.1,
    pulse: 0,
    eyesClosed: false,
  };
  if (state === 'sleep') return {
    offsetY: 0,
    scaleX: renderScale * (1.16 + wave * 0.025),
    scaleY: renderScale * (0.72 - wave * 0.015),
    lean: 0,
    pulse: 0,
    eyesClosed: true,
  };
  if (state === 'react') {
    const pulse = Math.sin(progress * Math.PI);
    return {
      offsetY: pulse * 5,
      scaleX: renderScale * (1 + pulse * 0.1),
      scaleY: renderScale * (1 + pulse * 0.1),
      lean: (0.5 - progress) * 0.16,
      pulse,
      eyesClosed: progress > 0.42 && progress < 0.68,
    };
  }
  if (state === 'observe') return {
    offsetY: Math.max(0, wave) * 0.8,
    scaleX: renderScale,
    scaleY: renderScale * (1 + Math.max(0, wave) * 0.025),
    lean: wave * 0.025,
    pulse: 0,
    eyesClosed: false,
  };
  if (state === 'play') return {
    offsetY: Math.abs(wave) * 4.5,
    scaleX: renderScale * (1 + Math.max(0, wave) * 0.08),
    scaleY: renderScale * (1 - Math.max(0, wave) * 0.05),
    lean: wave * 0.16,
    pulse: Math.max(0, wave) * 0.35,
    eyesClosed: false,
  };
  if (state === 'listen') return {
    offsetY: Math.max(0, wave) * 1.2,
    scaleX: renderScale * (1 - Math.abs(wave) * 0.018),
    scaleY: renderScale * (1 + Math.abs(wave) * 0.025),
    lean: wave * 0.08,
    pulse: 0,
    eyesClosed: false,
  };
  return {
    offsetY: wave * 1.2,
    scaleX: renderScale * (1 - wave * 0.015),
    scaleY: renderScale * (1 + wave * 0.02),
    lean: wave * 0.02,
    pulse: 0,
    eyesClosed: frameIndexBlink(wave),
  };
}

function frameIndexBlink(wave: number): boolean {
  return wave < -0.82;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
