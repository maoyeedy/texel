import { afterAll, beforeAll, expect, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import { createStatusSlot } from "../src/client/ui/statusSlot.ts";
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
