import { AudioBus } from './AudioBus';
import { findAudioCue } from './AudioCueMap';
import type { AudioCueId } from '../core/contracts/ids';

export type AudioPage = 'title' | 'combat' | 'loadout' | 'home';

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
  private audioSource: { clip?: unknown; play(): void } | null = null;

  public attach(node: unknown): void {
    const host = node as { getComponent?(name: string): { clip?: unknown; play(): void } | null; addComponent?(name: string): { clip?: unknown; play(): void } };
    this.audioSource = host.getComponent?.('AudioSource') ?? host.addComponent?.('AudioSource') ?? null;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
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
    const accepted = bus.play(cue, duration);
    if (accepted) this.playActualCue(cueId, duration);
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

  private playActualCue(cueId: AudioCueId, duration: number): void {
    if (this.audioSource?.clip) this.audioSource.play();
    const AudioContextConstructor = (globalThis as typeof globalThis & { AudioContext?: new () => AudioContext }).AudioContext;
    if (!AudioContextConstructor) return;
    try {
      const context = new AudioContextConstructor();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const frequency = cueId.startsWith('music.') ? 110 : cueId.includes('player-hit') ? 180 : cueId.includes('boss') ? 90 : cueId.includes('weapon') ? 320 : 240;
      oscillator.frequency.value = frequency;
      oscillator.type = cueId.startsWith('music.') ? 'triangle' : 'square';
      gain.gain.setValueAtTime(0.035, context.currentTime);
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
