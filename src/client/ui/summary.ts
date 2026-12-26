import type { IPackedSheetData } from "./types.ts";

/** Share of the sheets that sprites use; a duplicate is stored once, so it counts once. */
export function fillPercent(sheets: IPackedSheetData[]): number {
  let used = 0;
  let total = 0;
  for (const sheet of sheets) {
    total += sheet.buffer.width * sheet.buffer.height;
    for (const rect of sheet.data) if (!rect.cloned) used += rect.frame.w * rect.frame.h;
  }
  return total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
}

export function duplicateCount(sheets: IPackedSheetData[]): number {
  return sheets.reduce((sum, sheet) => sum + sheet.data.filter((rect) => rect.cloned).length, 0);
}

/** The atlas in a few words: its size and fill, or the number of sheets. */
export function atlasReadout(sheets: IPackedSheetData[]): string {
  if (!sheets.length) return "No sprites";
  const size = sheets.length > 1 ? `${sheets.length} sheets` : `${sheets[0].buffer.width}x${sheets[0].buffer.height}`;
  return `${size}, ${fillPercent(sheets)}% full`;
}
