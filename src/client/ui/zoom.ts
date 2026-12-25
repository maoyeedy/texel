/** Zoom steps of the preview; 1 is 100%. */
export const ZOOM_STEPS = [0.25, 0.5, 1, 2, 3, 4, 5, 6, 7, 8] as const;

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 8;

/** The next step up or down from any zoom, also from one that Fit chose between the steps. */
export function zoomStep(zoom: number, direction: 1 | -1): number {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > zoom) ?? ZOOM_MAX;
  return ZOOM_STEPS.findLast((step) => step < zoom) ?? Math.min(zoom, ZOOM_MIN);
}

interface ISize {
  width: number;
  height: number;
}

interface IFitLayout {
  /** Space between two sheets. */
  gap: number;
  /** Height of the caption above a sheet. */
  caption: number;
  /** A sheet narrower than this still takes this much. */
  minWidth?: number;
  max?: number;
}

/** Sheet borders, both sides together. */
const BORDER = 2;

/** How the preview draws the sheets: the zoom and how many stand side by side. */
export interface IView {
  zoom: number;
  columns: number;
  /** Sheets this view was made for. */
  count: number;
  /** The zoom is the one Fit would choose now. */
  fitted?: boolean;
}

/** Whether a grid of `columns` columns is inside the box, by width alone or whole. */
function fits(sheets: ISize[], box: ISize, { gap, caption, minWidth = 0 }: IFitLayout, zoom: number, columns: number): boolean {
  const widths: number[] = [];
  const heights: number[] = [];
  for (const [ix, sheet] of sheets.entries()) {
    const drawn = Math.floor(sheet.width * zoom) + BORDER;
    const column = ix % columns;
    const row = Math.floor(ix / columns);
    widths[column] = Math.max(widths[column] ?? 0, drawn, Math.min(minWidth, box.width));
    heights[row] = Math.max(heights[row] ?? 0, Math.floor(sheet.height * zoom) + BORDER + caption);
  }
  const span = (sizes: number[]): number => sizes.reduce((sum, size) => sum + size, gap * (sizes.length - 1));
  return span(widths) <= box.width && span(heights) <= box.height;
}

/** Column counts from all side by side to stacked, the one that keeps the earlier arrangement first. */
function arrangements(count: number, last: IView | null): number[] {
  const all = Array.from({ length: count }, (_, ix) => count - ix);
  // One sheet has no arrangement to keep.
  if (!last || last.count < 2) return all;
  const kept = last.columns >= last.count ? count : Math.min(last.columns, count);
  return [kept, ...all.filter((columns) => columns !== kept)];
}

const zoomsFrom = (max: number): number[] => {
  const steps = [16, 12, 10, ...ZOOM_STEPS.toReversed(), ...Array.from({ length: 24 }, (_, ix) => (24 - ix) / 100)];
  return [max, ...steps.filter((zoom) => zoom < max)];
};

/**
 * The view after `last`. Without one (first pack, Fit pressed, another box) it is the largest whole step
 * that shows every sheet, or below the smallest step the largest whole percent. After one, the zoom and
 * the arrangement stay while the sheets fit, and the zoom only goes down. `picked` is a zoom the user
 * chose instead of Fit.
 */
export function nextView(last: IView | null, sheets: ISize[], box: ISize, layout: IFitLayout, picked: number | null = null): IView {
  const view = chooseView(last, sheets, box, layout, picked);
  return { ...view, fitted: view.zoom === chooseView(null, sheets, box, layout, null).zoom };
}

function chooseView(last: IView | null, sheets: ISize[], box: ISize, layout: IFitLayout, picked: number | null): IView {
  const count = sheets.length;
  const order = arrangements(count, last);
  const view = (zoom: number, columns: number): IView => ({ zoom, columns, count });
  if (picked !== null) {
    // Too tall only scrolls down, so the width alone decides the columns.
    const wide = order.find((columns) => fits(sheets, { width: box.width, height: Infinity }, layout, picked, columns));
    return view(picked, wide ?? 1);
  }
  const max = layout.max ?? ZOOM_MAX;
  for (const zoom of zoomsFrom(Math.min(max, last?.zoom ?? 16))) {
    const columns = order.find((columns) => fits(sheets, box, layout, zoom, columns));
    if (columns) return view(zoom, columns);
  }
  return view(0.01, order[0] ?? 1);
}

/** The zoom that Fit chooses for a box. */
export function fitZoom(sheets: ISize[], box: ISize, layout: IFitLayout): number {
  return nextView(null, sheets, box, layout).zoom;
}
