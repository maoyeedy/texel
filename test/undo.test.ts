import { afterAll, beforeAll, beforeEach, expect, setSystemTime, test } from "bun:test";
import { installDomShim } from "../src/cli/canvas.ts";
import { Observer, GLOBAL_EVENT } from "../src/client/Observer.ts";
import { createStatusSlot, type IStatus } from "../src/client/ui/statusSlot.ts";
import { offerResetUndo } from "../src/client/ui/resetUndo.ts";
import { clearUndo, offerRemovalUndo, undoLast } from "../src/client/ui/undoStack.ts";
import { applyOptionsDefaults, resetOptions, type IPackOptionsFull } from "../src/client/ui/packOptions.ts";
import { isDeleteKey } from "../src/client/ui/deleteKey.ts";
import { mergeImages, removeSelected, selectOnly } from "../src/client/utils/mergeImages.ts";

beforeAll(installDomShim);
beforeEach(clearUndo);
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

/** A sprite list, the steps done to it and the settings Resets taken back, driven like the page drives them. */
function session(): {
  list: Record<string, { _base64: string; selected: boolean }>;
  add: (name: string, content?: string) => void;
  remove: (...names: string[]) => void;
  reset: () => (current: IPackOptionsFull) => void;
  seen: string[];
} {
  const list: Record<string, { _base64: string; selected: boolean }> = {};
  const seen: string[] = [];
  const add = (name: string, content = name): void => void (list[name] = { _base64: content, selected: false });
  return {
    list,
    seen,
    add,
    remove: (...names) => {
      const removed = Object.fromEntries(names.map((name) => [name, list[name]]));
      for (const name of names) delete list[name];
      offerRemovalUndo(
        removed,
        () => list,
        (back, done) => {
          done();
          Object.assign(list, back);
          seen.push(`back ${Object.keys(back).join(" ")}`);
        },
      );
    },
    reset: () => offerResetUndo(applyOptionsDefaults(null), () => void seen.push("settings back")),
  };
}

test.each<{ name: string; steps: (page: ReturnType<typeof session>) => void; presses: number; back: string[] }>([
  { name: "takes back removals, newest first", steps: (p) => (p.remove("a"), p.remove("b")), presses: 2, back: ["back b", "back a"] },
  { name: "takes back one step for each press", steps: (p) => (p.remove("a"), p.remove("b")), presses: 1, back: ["back b"] },
  { name: "does nothing when no step is left", steps: (p) => p.remove("a"), presses: 3, back: ["back a"] },
  { name: "takes back a Reset and the removal before it", steps: (p) => (p.remove("a"), p.reset()), presses: 2, back: ["settings back", "back a"] },
  { name: "skips a removal whose sprites were added again", steps: (p) => (p.remove("a"), p.remove("b"), p.add("b")), presses: 1, back: ["back a"] },
  { name: "brings back only what was not added again", steps: (p) => (p.remove("a", "b"), p.add("a")), presses: 1, back: ["back b"] },
  { name: "offers a sprite again whose name now holds another image", steps: (p) => (p.remove("a"), p.add("a", "new")), presses: 1, back: ["back a"] },
  {
    name: "skips a Reset after a setting changed",
    steps: (p) => {
      p.remove("a");
      const changed = p.reset();
      changed({ ...applyOptionsDefaults(null), padding: 4 });
      changed(applyOptionsDefaults(null));
    },
    presses: 1,
    back: ["back a"],
  },
])("Ctrl+Z $name", ({ steps, presses, back }) => {
  const page = session();
  page.add("a");
  page.add("b");
  steps(page);
  for (let press = 0; press < presses; press++) undoLast();
  expect(page.seen).toEqual(back);
});

test("the button and Ctrl+Z are one step, and using one uses it up for both", () => {
  let button: (() => void) | undefined;
  let shown: string | null = null;
  const slot = createStatusSlot((status) => {
    shown = status?.text ?? null;
    button = status?.undo ?? button;
  });
  const page = session();
  page.add("a");
  page.add("b");
  page.remove("a");
  page.remove("b");
  button!();
  undoLast();
  undoLast();
  button!();
  slot.dispose();
  expect(page.seen).toEqual(["back b", "back a"]);
  expect(shown).toBeNull();
});

test("a removal that was asked about and cancelled stays for the next Ctrl+Z", () => {
  let asked = 0;
  offerRemovalUndo(
    { a: { _base64: "old" } },
    () => ({ a: { _base64: "new" } }),
    (_, done) => {
      // Cancel the first question, answer the second.
      if (++asked === 2) done();
    },
  );
  for (let press = 0; press < 3; press++) undoLast();
  expect(asked).toBe(2);
});

test("after an Undo the restored sprites are the selection, and only they", () => {
  const image = (selected: boolean): { selected: boolean } => ({ selected });
  const images = { "a.png": image(false), "a-2.png": image(false), "b.png": image(true) };
  expect(selectOnly(images, [images["a-2.png"]])).toEqual(["a-2.png"]);
  expect(Object.values(images).map((item) => item.selected)).toEqual([false, true, false]);
});
