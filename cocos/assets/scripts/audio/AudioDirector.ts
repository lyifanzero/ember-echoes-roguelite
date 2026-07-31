import { AudioBus } from './AudioBus';
import { findAudioCue } from './AudioCueMap';
import type { AudioCueId } from '../core/contracts/ids';

export type AudioPage = 'title' | 'combat' | 'loadout' | 'home';

export class AudioDirector {
  public readonly music = new AudioBus('music');
  public readonly sfx = new AudioBus('sfx');
  public readonly ui = new AudioBus('ui');
  private readonly musicByPage: Record<AudioPage, AudioCueId | null> = {
    title: null,
    combat: null,
    loadout: null,
    home: null,
  };
  private muted = false;
  private currentPage: AudioPage = 'title';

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
    return bus.play(cue, duration);
  }

  public update(deltaSeconds: number): void {
    this.music.update(deltaSeconds);
    this.sfx.update(deltaSeconds);
    this.ui.update(deltaSeconds);
  }

  public get page(): AudioPage {
    return this.currentPage;
  }
}
