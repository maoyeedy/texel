import { expect, test } from "bun:test";
import { ASSETS, INSPECTOR, PREVIEW_MIN, dragPane, paneWidths, type IPaneWidths } from "../src/client/ui/paneWidths.ts";

/** The row of a window is the window less its padding of 6 on each side. */
const row = (window: number): number => window - 12;

test.each([
  { window: 1440, stored: [328, 312], shown: [328, 312] },
  { window: 1100, stored: [328, 312], shown: [328, 312] },
  { window: 800, stored: [328, 312], shown: [180, 312] },
  { window: 740, stored: [328, 312], shown: [146, 286] },
  { window: 1440, stored: [420, 460], shown: [420, 460] },
  { window: 1100, stored: [420, 460], shown: [332, 460] },
  { window: 800, stored: [420, 460], shown: [146, 346] },
  { window: 800, stored: [146, 286], shown: [146, 286] },
  { window: 740, stored: [420, 460], shown: [146, 286] },
])("$window px shows $stored as $shown", ({ window, stored: [assets, inspector], shown: [left, right] }) => {
  expect(paneWidths({ assets: assets, inspector: inspector }, row(window))).toEqual({ assets: left, inspector: right });
});

const ends = [
  { pane: "assets" as const, to: 0 },
  { pane: "assets" as const, to: 9999 },
  { pane: "inspector" as const, to: 0 },
  { pane: "inspector" as const, to: 9999 },
];

// A drag stops at a minimum, and a reload of what it stored gives the picture the drag left.
test.each([740, 800, 1100, 1440].flatMap((window) => ends.map((end) => ({ window, ...end }))))("$window px: $pane dragged to $to keeps every minimum, also after a reload", ({ window, pane, to }) => {
  const before: IPaneWidths = { assets: ASSETS.initial, inspector: INSPECTOR.initial };
  const { stored, shown } = dragPane(before, pane, to, row(window));
  expect(shown.assets).toBeGreaterThanOrEqual(ASSETS.min);
  expect(shown.inspector).toBeGreaterThanOrEqual(INSPECTOR.min);
  expect(row(window) - 16 - shown.assets - shown.inspector).toBeGreaterThanOrEqual(PREVIEW_MIN);
  expect(paneWidths(stored, row(window))).toEqual(shown);
});

test.each([
  { pane: "assets" as const, to: 9999, shown: [206, 286], saved: [420, 286] },
  { pane: "inspector" as const, to: 9999, shown: [146, 346], saved: [328, 460] },
])("800 px: $pane dragged to its far end gives $shown", ({ pane, to, shown: [left, right], saved: [assets, inspector] }) => {
  const next = dragPane({ assets: 328, inspector: 312 }, pane, to, row(800));
  expect(next).toEqual({ shown: { assets: left, inspector: right }, stored: { assets: assets, inspector: inspector } });
});
