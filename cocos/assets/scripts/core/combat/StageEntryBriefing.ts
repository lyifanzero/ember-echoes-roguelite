export const STAGE_ENTRY_BRIEFING_SECONDS = 2.4;

export interface StageEntryBriefingInput {
  runSeed: number;
  stage: number;
  finalStage: number;
  stageName: string;
  routeName: string;
  pressureTier: 'low' | 'medium' | 'high';
  durationSeconds: number;
  boss: boolean;
  salvageName: string;
  salvageQuantity: number;
}

export interface StageEntryBriefingSnapshot {
  title: string;
  detail: string;
  hierarchy: 'normal' | 'boss';
  remainingSeconds: number;
}

export class StageEntryBriefingTracker {
  private key: string | null = null;
  private remainingSeconds = 0;

  public update(input: StageEntryBriefingInput, deltaSeconds: number): StageEntryBriefingSnapshot | null {
    const key = `${input.runSeed}:${input.stage}`;
    if (this.key !== key) {
      this.key = key;
      this.remainingSeconds = STAGE_ENTRY_BRIEFING_SECONDS;
    } else {
      this.remainingSeconds = Math.max(0, this.remainingSeconds - Math.max(0, deltaSeconds));
    }
    if (this.remainingSeconds <= 0) return null;

    const pressure = input.pressureTier === 'low' ? '低压' : input.pressureTier === 'high' ? '高压' : '中压';
    return {
      title: `第 ${input.stage} / ${input.finalStage} 关 · ${input.stageName}`,
      detail: input.boss
        ? `Boss 战 · 击破余烬看守 · ${Math.round(input.durationSeconds)} 秒时限 · ${input.salvageName} ×${input.salvageQuantity}`
        : `${pressure} · ${input.routeName} · 存活 ${Math.round(input.durationSeconds)} 秒 · ${input.salvageName} ×${input.salvageQuantity}`,
      hierarchy: input.boss ? 'boss' : 'normal',
      remainingSeconds: this.remainingSeconds,
    };
  }

  public reset(): void {
    this.key = null;
    this.remainingSeconds = 0;
  }
}
