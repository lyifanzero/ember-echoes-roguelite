export function resolveCenteredColumnX(index: number, columnCount: number, itemWidth: number, gap: number): number {
  const safeCount = Math.max(1, Math.floor(columnCount));
  const safeIndex = Math.min(safeCount - 1, Math.max(0, Math.floor(index)));
  const step = Math.max(0, itemWidth) + Math.max(0, gap);
  return (safeIndex - (safeCount - 1) / 2) * step;
}
