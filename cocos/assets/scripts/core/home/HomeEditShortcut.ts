export type HomeEditHistoryShortcut = 'undo' | 'redo';

export interface HomeEditShortcutInput {
  editing: boolean;
  control: boolean;
  shift: boolean;
  repeated: boolean;
  key: 'z' | 'y' | 'other';
}

export function resolveHomeEditHistoryShortcut(input: HomeEditShortcutInput): HomeEditHistoryShortcut | null {
  if (!input.editing || !input.control || input.repeated) return null;
  if (input.key === 'y') return 'redo';
  if (input.key === 'z') return input.shift ? 'redo' : 'undo';
  return null;
}
