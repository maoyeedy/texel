import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import { sameOptions, type IPackOptionsFull } from "./packOptions.ts";
import type { IStatus } from "./statusSlot.ts";

/**
 * Says that the settings were reset to `after`. The returned function is given the settings after each
 * edit: once one differs, Undo would take that edit back too, so the message goes.
 */
export function offerResetUndo(after: IPackOptionsFull, undo: () => void): (current: IPackOptionsFull) => void {
  const status: IStatus = { text: "Settings reset", undo };
  Observer.emit(GLOBAL_EVENT.SHOW_STATUS, status);
  return (current) => {
    if (!sameOptions(after, current)) Observer.emit(GLOBAL_EVENT.CLEAR_STATUS, status);
  };
}
