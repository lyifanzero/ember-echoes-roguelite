export interface ClockPort {
  now(): number;
}

export class RuntimeClockAdapter implements ClockPort {
  public now(): number {
    return Date.now();
  }
}
