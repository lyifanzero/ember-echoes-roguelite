import { AudioBus } from './AudioBus';
import { findAudioCue, resolveProceduralAudioProfile } from './AudioCueMap';
import type { AudioCueId } from '../core/contracts/ids';
import type { AudioSettingsState } from '../core/AudioSettings';

export type AudioPage = 'title' | 'combat' | 'loadout' | 'home';

export interface AudioSourceLike {
  clip?: unknown;
  volume?: number;
  play(): void;
}

export class AudioDirector {
  public readonly music = new AudioBus('music');
  public readonly sfx = new AudioBus('sfx');
  public readonly ui = new AudioBus('ui');
  private readonly musicByPage: Record<AudioPage, AudioCueId | null> = {
    title: 'music.title',
    combat: 'music.combat',
    loadout: 'music.loadout',
    home: 'music.home',
  };
  private muted = false;
  private currentPage: AudioPage = 'title';
  private audioSource: AudioSourceLike | null = null;

  public attach(source: AudioSourceLike | null): void {
    this.audioSource = source;
    if (this.audioSource && typeof this.audioSource.volume === 'number') this.audioSource.volume = this.muted ? 0 : this.music.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioSource && typeof this.audioSource.volume === 'number') this.audioSource.volume = muted ? 0 : this.music.volume;
  }

  public setSettings(settings: AudioSettingsState): void {
    const muted = !settings.audioEnabled;
    if (this.muted === muted
      && this.music.volume === settings.musicVolume
      && this.sfx.volume === settings.sfxVolume
      && this.ui.volume === settings.sfxVolume) return;
    this.muted = muted;
    this.music.volume = settings.musicVolume;
    this.sfx.volume = settings.sfxVolume;
    this.ui.volume = settings.sfxVolume;
    if (this.audioSource && typeof this.audioSource.volume === 'number') this.audioSource.volume = this.muted ? 0 : this.music.volume;
  }

  public setPage(page: AudioPage): void {
    this.currentPage = page;
    this.music.clear();
    const cue = this.musicByPage[page];
    if (cue) this.request(cue, 1);
  }

  public setPageCue(page: AudioPage, cueId: AudioCueId | null): void {
    this.musicByPage[page] = cueId;
    if (page === this.currentPage) this.setPage(page);
  }

  public request(cueId: AudioCueId, duration = 0.25): boolean {
    if (this.muted) return false;
    const cue = findAudioCue(cueId);
    const bus = cue.bus === 'music' ? this.music : cue.bus === 'ui' ? this.ui : this.sfx;
    if (bus.volume <= 0) return false;
    const accepted = bus.play(cue, duration);
    if (accepted) this.playActualCue(cueId, duration, bus.volume);
    return accepted;
  }

  public update(deltaSeconds: number): void {
    this.music.update(deltaSeconds);
    this.sfx.update(deltaSeconds);
    this.ui.update(deltaSeconds);
  }

  public get page(): AudioPage {
    return this.currentPage;
  }

  private playActualCue(cueId: AudioCueId, duration: number, volume: number): void {
    if (this.audioSource?.clip) {
      if (typeof this.audioSource.volume === 'number') this.audioSource.volume = volume;
      this.audioSource.play();
    }
    const AudioContextConstructor = (globalThis as typeof globalThis & { AudioContext?: new () => AudioContext }).AudioContext;
    if (!AudioContextConstructor) return;
    try {
      const context = new AudioContextConstructor();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const profile = resolveProceduralAudioProfile(cueId);
      oscillator.frequency.value = profile.frequency;
      oscillator.type = profile.oscillatorType;
      gain.gain.setValueAtTime(0.035 * volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + Math.min(0.45, Math.max(0.04, duration)));
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + Math.min(0.45, Math.max(0.04, duration)));
      oscillator.addEventListener('ended', () => void context.close());
    } catch {
      // Browser audio can be unavailable until a user gesture; the strategy bus remains valid.
    }
  }
}
