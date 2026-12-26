// The steps that offered Undo, newest last. Ctrl+Z and the button in the status bar take from the same
// steps, which outlive their messages.

import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import { missingImages } from "../utils/mergeImages.ts";
import type { IStatus } from "./statusSlot.ts";

interface IStep {
  status: IStatus;
  /**
   * Takes the step back, or returns false when nothing of it can come back. `done` ends the step once
   * something did: a question that was cancelled leaves it for the next Undo.
   */
  run: (done: () => void) => boolean;
}

const steps: IStep[] = [];

/** Ends a step and its message; false when it was already used or dropped. */
function end(step: IStep): boolean {
  const at = steps.indexOf(step);
  if (at < 0) return false;
  steps.splice(at, 1);
  Observer.emit(GLOBAL_EVENT.CLEAR_STATUS, step.status);
  return true;
}

/** Says `text` with an Undo. The returned function drops the step, once it would overwrite newer work. */
export function offerUndo(text: string, run: (done: () => void) => boolean): () => void {
  const undo = (): void => {
    if (steps.includes(step) && !run(() => void end(step))) end(step);
  };
  const step: IStep = { status: { text, undo }, run };
  steps.push(step);
  Observer.emit(GLOBAL_EVENT.SHOW_STATUS, step.status);
  return () => void end(step);
}

/** Takes back the newest step that still fits. */
export function undoLast(): void {
  for (let step = steps.at(-1); step; step = steps.at(-1)) {
    const last = step;
    if (last.run(() => void end(last))) return;
    end(last);
  }
}

/** For a new or opened project: no step of the last one fits it. */
export function clearUndo(): void {
  for (let step = steps.at(-1); step; step = steps.at(-1)) end(step);
}

/** The Undo of a removal. Sprites that were added again since are left as they are. */
export function offerRemovalUndo<T extends { _base64?: string }>(removed: Record<string, T>, current: () => Record<string, T>, restore: (back: Record<string, T>, done: () => void) => void): void {
  const count = Object.keys(removed).length;
  offerUndo(`Removed ${count} ${count === 1 ? "sprite" : "sprites"}`, (done) => {
    const back = missingImages(current(), removed);
    if (!Object.keys(back).length) return false;
    restore(back, done);
    return true;
  });
}
