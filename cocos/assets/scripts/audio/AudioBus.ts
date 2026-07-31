import type { AudioBusId, AudioCueDefinition } from './AudioCueMap';

interface ActiveVoice {
  cueId: string;
  remaining: number;
  priority: number;
}

export class AudioBus {
  private readonly active: ActiveVoice[] = [];
  private readonly lastPlayed = new Map<string, number>();
  private now = 0;

  public constructor(public readonly id: AudioBusId, public volume = 1) {}

  public play(cue: AudioCueDefinition, duration = 0.25): boolean {
    if (this.lastPlayed.has(cue.id) && this.now - (this.lastPlayed.get(cue.id) ?? 0) < cue.cooldownSeconds) return false;
    if (this.active.length >= cue.maxConcurrent) {
      const replaceable = this.active.findIndex((voice) => voice.priority < cue.priority);
      if (replaceable < 0) return false;
      this.active.splice(replaceable, 1);
    }
    this.active.push({ cueId: cue.id, remaining: duration, priority: cue.priority });
    this.lastPlayed.set(cue.id, this.now);
    return true;
  }

  public update(deltaSeconds: number): void {
    this.now += Math.max(0, deltaSeconds);
    for (let index = this.active.length - 1; index >= 0; index--) {
      this.active[index].remaining -= deltaSeconds;
      if (this.active[index].remaining <= 0) this.active.splice(index, 1);
    }
  }

  public get activeCount(): number {
    return this.active.length;
  }

  public clear(): void {
    this.active.length = 0;
    this.lastPlayed.clear();
  }
}
