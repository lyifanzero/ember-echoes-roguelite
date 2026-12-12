export function resolveTextRows(
  items: readonly string[],
  itemsPerRow: number,
  emptyLabel = '无',
  separator = ' · ',
): readonly string[] {
  const normalized = items.map((item) => item.trim()).filter((item) => item.length > 0);
  if (normalized.length === 0) return [emptyLabel];
  const rowSize = Math.max(1, Math.floor(itemsPerRow));
  const rows: string[] = [];
  for (let index = 0; index < normalized.length; index += rowSize) {
    rows.push(normalized.slice(index, index + rowSize).join(separator));
  }
  return rows;
}
