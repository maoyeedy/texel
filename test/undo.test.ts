import { afterAll, beforeAll, expect, setSystemTime, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import { createStatusSlot, type IStatus } from "../src/client/ui/statusSlot.ts";
import { offerResetUndo } from "../src/client/ui/resetUndo.ts";
import { applyOptionsDefaults, resetOptions } from "../src/client/ui/packOptions.ts";
import { isDeleteKey } from "../src/client/ui/deleteKey.ts";
import { mergeImages, removeSelected } from "../src/client/utils/mergeImages.ts";

beforeAll(installDomShim);
afterAll(() => Observer.removeAllListeners());

test("an Undo message is back after the repack that its step starts", () => {
  let shown: string | null = null;
  const slot = createStatusSlot((status) => (shown = status?.text ?? null));
  const seen: (string | null)[] = [];
  Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text: "Removed 1 sprite", undo: () => {} });
  seen.push(shown);
  Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
  seen.push(shown);
  Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  seen.push(shown);
  slot.dispose();
  expect(seen).toEqual(["Removed 1 sprite", "Packing...", "Removed 1 sprite"]);
});

test("a repack does not restart the time of an Undo message", () => {
  const shown: (IStatus | null)[] = [];
  const slot = createStatusSlot((status) => shown.push(status));
  const at = (ms: number, event: string, ...args: unknown[]): void => {
    setSystemTime(new Date(ms));
    Observer.emit(event, ...args);
  };
  at(0, GLOBAL_EVENT.SHOW_STATUS, { text: "Removed 1 sprite", undo: () => {} });
  // Two repacks: 2 s and 1 s of the 5 s are spent on screen, the packing time is not.
  at(2000, GLOBAL_EVENT.SHOW_SHADER);
  at(12_000, GLOBAL_EVENT.HIDE_SHADER);
  at(13_000, GLOBAL_EVENT.SHOW_SHADER);
  at(20_000, GLOBAL_EVENT.HIDE_SHADER);
  setSystemTime();
  slot.dispose();
  expect(shown.map((status) => status?.timeout)).toEqual([undefined, 0, 3000, 0, 2000]);
});

test.each([
  { name: "nothing changed", change: {}, left: "Settings reset" },
  { name: "the same value as typed text", change: { alphaThreshold: "0" }, left: "Settings reset" },
  { name: "another padding", change: { padding: 4 }, left: null },
  { name: "another format", change: { exporter: "XML" }, left: null },
])("a changed setting ends the Undo of Reset: $name", ({ change, left }) => {
  const shown: (IStatus | null)[] = [];
  const slot = createStatusSlot((status) => shown.push(status));
  const after = resetOptions(applyOptionsDefaults({ padding: 2 }));
  const settingsChanged = offerResetUndo(after, () => {});
  // The repack that Reset starts.
  Observer.emit(GLOBAL_EVENT.SHOW_SHADER);
  Observer.emit(GLOBAL_EVENT.HIDE_SHADER);
  settingsChanged({ ...after, ...change });
  slot.dispose();
  expect(shown.at(-1)?.text ?? null).toBe(left);
});

test("a changed setting leaves a later message alone", () => {
  const shown: (IStatus | null)[] = [];
  const slot = createStatusSlot((status) => shown.push(status));
  const after = applyOptionsDefaults(null);
  const settingsChanged = offerResetUndo(after, () => {});
  Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text: "Removed 1 sprite", undo: () => {} });
  settingsChanged({ ...after, padding: 4 });
  slot.dispose();
  expect(shown.at(-1)?.text).toBe("Removed 1 sprite");
});

test("Undo of a removal gives back the same sprites", () => {
  const image = (selected: boolean): { _base64: string; selected: boolean } => ({ _base64: "x", selected });
  const images = { "a.png": image(true), "d/b.png": image(false), "d/c.png": image(true) };
  const { kept, removed } = removeSelected(images);
  expect(Object.keys(kept)).toEqual(["d/b.png"]);
  expect(Object.keys(removed)).toEqual(["a.png", "d/c.png"]);
  expect(mergeImages(kept, removed, false)).toEqual(images);
});

const press = { key: "Delete", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, defaultPrevented: false };

test.each([
  { name: "on the sprite list", event: {}, on: "sprites", removes: true },
  { name: "in a text field or on a button", event: {}, on: "elsewhere", removes: false },
  { name: "while a dialog is open", event: {}, on: "sprites", dialog: true, removes: false },
  { name: "on key repeat", event: { repeat: true }, on: "sprites", removes: false },
  { name: "with a modifier", event: { ctrlKey: true }, on: "sprites", removes: false },
  { name: "when already handled", event: { defaultPrevented: true }, on: "sprites", removes: false },
  { name: "as Backspace", event: { key: "Backspace" }, on: "sprites", removes: false },
])("Delete $name removes sprites: $removes", ({ event, on, dialog, removes }) => {
  expect(isDeleteKey({ ...press, ...event }, on === "sprites", dialog === true)).toBe(removes);
});
