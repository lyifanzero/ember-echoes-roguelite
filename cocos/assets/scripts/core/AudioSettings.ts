export interface AudioSettingsState {
  audioEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const AUDIO_VOLUME_STEPS: readonly number[] = Object.freeze([1, 0.75, 0.5, 0.25, 0]);

export function resolveAudioSettings(input?: {
  audioEnabled?: unknown;
  musicVolume?: unknown;
  sfxVolume?: unknown;
}): AudioSettingsState {
  return {
    audioEnabled: typeof input?.audioEnabled === 'boolean' ? input.audioEnabled : true,
    musicVolume: normalizeAudioVolume(input?.musicVolume),
    sfxVolume: normalizeAudioVolume(input?.sfxVolume),
  };
}

export function normalizeAudioVolume(value: unknown, fallback = 1): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : Math.max(0, Math.min(1, fallback));
}

export function nextAudioVolume(value: number): number {
  const normalized = normalizeAudioVolume(value);
  const next = AUDIO_VOLUME_STEPS.find((step) => step < normalized - 0.001);
  return next ?? AUDIO_VOLUME_STEPS[0];
}
