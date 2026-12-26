/**
 * Narrowest and widest a side pane can be. At the narrowest none of its texts is cut: the Sprites toolbar
 * is down to its icons, and the Inspector still holds its longest option.
 */
export const ASSETS = { key: "texel-assets-width", initial: 328, min: 146, max: 420 };
export const INSPECTOR = { key: "texel-inspector-width", initial: 312, min: 286, max: 460 };
/** The narrowest preview that holds its display toolbar. */
export const PREVIEW_MIN = 280;
/** The two splitters. */
const BARS = 16;

export interface IPaneWidths {
  assets: number;
  inspector: number;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

/** What a row of this width shows of the stored widths. A narrow one takes from Sprites first. */
export function paneWidths(stored: IPaneWidths, row: number): IPaneWidths {
  const space = row - BARS - PREVIEW_MIN;
  const inspector = clamp(stored.inspector, INSPECTOR.min, space - ASSETS.min);
  return { assets: clamp(stored.assets, ASSETS.min, space - inspector), inspector };
}

/** A pane sized by the user: what to store from now on, and what that shows. */
export function dragPane(stored: IPaneWidths, pane: keyof IPaneWidths, width: number, row: number): { stored: IPaneWidths; shown: IPaneWidths } {
  const { min, max } = pane === "assets" ? ASSETS : INSPECTOR;
  const next = { ...stored, [pane]: clamp(width, min, max) };
  // The Inspector has the first claim, so Sprites can only grow if the Inspector's own width gives way.
  if (pane === "assets") {
    const room = row - BARS - PREVIEW_MIN - next.assets;
    if (room < paneWidths(stored, row).inspector) next.inspector = Math.max(INSPECTOR.min, room);
  }
  return { stored: next, shown: paneWidths(next, row) };
}
