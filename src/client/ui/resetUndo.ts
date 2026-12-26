import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import { sameOptions, type IPackOptionsFull } from "./packOptions.ts";
import { offerUndo } from "./undoStack.ts";

/**
 * Says that the settings were reset to `after`. The returned function is given the settings after each
 * edit: once one differs, Undo would take that edit back too, so the step is dropped.
 */
export function offerResetUndo(after: IPackOptionsFull, undo: () => void): (current: IPackOptionsFull) => void {
  const drop = offerUndo("Settings reset", (done) => {
    done();
    undo();
    Observer.emit(GLOBAL_EVENT.SHOW_STATUS, { text: "Restored settings" });
    return true;
  });
  return (current) => {
    if (!sameOptions(after, current)) drop();
  };
}
