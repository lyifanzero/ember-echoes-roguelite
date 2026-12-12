import { clamp } from '../math';

export interface TelegraphTiming {
  telegraphRemaining: number;
  telegraphDuration: number;
}

export interface TelegraphReadability {
  remainingRatio: number;
  completionRatio: number;
  countdownScale: number;
}

/** Derives presentation timing from the same countdown used by gameplay. */
export function resolveTelegraphReadability(timing: Readonly<TelegraphTiming>): TelegraphReadability | null {
  if (!Number.isFinite(timing.telegraphRemaining)
    || !Number.isFinite(timing.telegraphDuration)
    || timing.telegraphRemaining <= 0
    || timing.telegraphDuration <= 0) {
    return null;
  }
  const remainingRatio = clamp(timing.telegraphRemaining / timing.telegraphDuration, 0, 1);
  return {
    remainingRatio,
    completionRatio: 1 - remainingRatio,
    countdownScale: 0.25 + remainingRatio * 0.75,
  };
}
