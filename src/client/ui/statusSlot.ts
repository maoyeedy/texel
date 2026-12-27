import { SAVED_TITLE } from "../exporters/folderPlan.ts";
import { Observer, GLOBAL_EVENT } from "../Observer.ts";
import type { IMessageBoxButton } from "./types.ts";

/** The kit's `Status`, which the linter cannot read from its .svelte file. */
export interface IStatus {
  text: string;
  kind?: "ok" | "warn" | "err";
  undo?: () => void;
  timeout?: number;
}

/** Auto-clear delay for errors in the status bar. */
const ERROR_CLEAR_MS = 4000;
/** The kit's auto-clear delay. */
const CLEAR_MS = 5000;

/**
 * The one message of the status bar. "Packing..." stands in front of it while a pack runs and does not
 * replace it, so that the Undo of a step survives the repack that the step starts.
 */
export function createStatusSlot(onChange: (shown: IStatus | null) => void): { clear: () => void; dispose: () => void } {
  let message: IStatus | null = null;
  let packing: IStatus | null = null;
  // The kit restarts the timeout of whatever it is given anew, so an Undo that a repack hid comes back
  // with only the time it had left.
  let shown: IStatus | null = null;
  let left = 0;
  let since = 0;
  const report = (): void => onChange(packing ?? shown);

  const show = (next: IStatus | null): void => {
    message = shown = next;
    left = next?.timeout ?? CLEAR_MS;
    since = Date.now();
    report();
  };
  const onShowShader = (): void => {
    if (!packing) left -= Date.now() - since;
    packing = { text: "Packing...", timeout: 0 };
    report();
  };
  const onHideShader = (): void => {
    if (packing) {
      since = Date.now();
      if (message?.undo) shown = left > 0 ? { ...message, timeout: left } : null;
    }
    packing = null;
    report();
  };
  const onClearStatus = (status: IStatus): void => {
    if (message === status) show(null);
  };
  // A question is answered in its dialog, and a finished save is no error; the other statements are repeated here.
  const onShowMessage = (content: unknown, buttons: Record<string, IMessageBoxButton> | null = null, title?: string): void => {
    if (!buttons && title !== SAVED_TITLE) show({ text: String(content), kind: "err", timeout: ERROR_CLEAR_MS });
  };

  Observer.on(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
  Observer.on(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
  Observer.on(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);
  Observer.on(GLOBAL_EVENT.SHOW_STATUS, show);
  Observer.on(GLOBAL_EVENT.CLEAR_STATUS, onClearStatus);

  return {
    clear: () => show(null),
    dispose: () => {
      Observer.off(GLOBAL_EVENT.SHOW_SHADER, onShowShader);
      Observer.off(GLOBAL_EVENT.HIDE_SHADER, onHideShader);
      Observer.off(GLOBAL_EVENT.SHOW_MESSAGE, onShowMessage);
      Observer.off(GLOBAL_EVENT.SHOW_STATUS, show);
      Observer.off(GLOBAL_EVENT.CLEAR_STATUS, onClearStatus);
    },
  };
}
